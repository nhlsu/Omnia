import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import OccasionType from "../../src/models/OccasionType.js";
import {
  addAdminOccasionType,
  AdminOccasionTypeConflictError,
} from "../../src/admin/addAdminOccasionType.js";
import express from "express";
import request from "supertest";
import adminRoutes from "../../src/routes/adminRoutes.js";
import { updateAdminOccasionType } from "../../src/admin/updateAdminOccasionType.js";

let mongo;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await OccasionType.init();
});

after(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    if (mongo) await mongo.stop();
  }
});

test("saves a new occasion with a trimmed name and active status", async () => {
  const occasion = await addAdminOccasionType({ name: "  Graduation  " });

  assert.equal(typeof occasion.id, "string");

  const saved = await OccasionType.findById(occasion.id).lean();
  assert.ok(saved);
  assert.equal(saved.name, "Graduation");
  assert.equal(saved.isActive, true);
});

test("rejects a duplicate occasion name regardless of case", async () => {
  await addAdminOccasionType({ name: "Wedding" });

  await assert.rejects(
    () => addAdminOccasionType({ name: "  wedding  " }),
    AdminOccasionTypeConflictError
  );

  const count = await OccasionType.countDocuments({ name: /^wedding$/i });
  assert.equal(count, 1);
});

test("adding an occasion type requires login", async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRoutes);

  await request(app)
    .post("/api/admin/occasion-types")
    .send({ name: "Guest event" })
    .expect(401);

  assert.equal(await OccasionType.countDocuments({ name: "Guest event" }), 0);
});

test("admin gets 201 for a new occasion, 400 for invalid input and 409 for a duplicate", async () => {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = { id: "admin-1", role: "admin", status: "active" };
    next();
  });
  app.use("/api/admin", adminRoutes);

  const path = "/api/admin/occasion-types";
  const created = await request(app)
    .post(path)
    .send({ name: "  Birthday  " })
    .expect(201);

  assert.equal(created.body.success, true);
  assert.equal(typeof created.body.data.id, "string");
  assert.equal(created.body.data.name, "Birthday");
  assert.equal(created.body.data.isActive, true);

  const invalid = await request(app)
    .post(path)
    .send({ name: " A " })
    .expect(400);

  assert.equal(invalid.body.success, false);

  const duplicate = await request(app)
    .post(path)
    .send({ name: "birthday" })
    .expect(409);

  assert.equal(duplicate.body.success, false);
  assert.equal(duplicate.body.message, "This occasion type already exists.");
  assert.equal(await OccasionType.countDocuments({ name: /^birthday$/i }), 1);
});

test("lists active and inactive occasion types with their wishlist counts", async () => {
  const inactive = await OccasionType.create({
    name: "anniversary",
    isActive: false,
  });

  const active = await OccasionType.create({
    name: "Baby shower",
    isActive: true,
  });

  await mongoose.connection.collection("registries").insertMany([
    { occasionTypeId: inactive.id },
    { occasionTypeId: inactive.id },
    { occasionTypeId: "another-occasion" },
  ]);

  const app = express();
  app.use((req, res, next) => {
    req.user = { id: "admin-1", role: "admin", status: "active" };
    next();
  });
  app.use("/api/admin", adminRoutes);

  const response = await request(app)
    .get("/api/admin/occasion-types")
    .expect(200);

  assert.equal(response.body.success, true);

  const occasions = response.body.data.filter(
    (item) => item.id === inactive.id || item.id === active.id
  );

  assert.deepEqual(occasions, [
    {
      id: inactive.id,
      name: "anniversary",
      isActive: false,
      wishlistCount: 2,
    },
    {
      id: active.id,
      name: "Baby shower",
      isActive: true,
      wishlistCount: 0,
    },
  ]);
});

test("renames an inactive occasion and preserves its wishlist link", async () => {
  const occasion = await OccasionType.create({
    name: "Family event",
    isActive: false,
  });

  const registries = mongoose.connection.collection("registries");
  const wishlist = await registries.insertOne({ occasionTypeId: occasion.id });

  const updated = await updateAdminOccasionType(occasion.id, {
    name: "  Family gathering  ",
  });

  assert.deepEqual(updated, {
    id: occasion.id,
    name: "Family gathering",
    isActive: false,
  });

  const saved = await OccasionType.findById(occasion.id).lean();
  assert.equal(saved.name, "Family gathering");

  const linked = await registries.findOne({ _id: wishlist.insertedId });
  assert.equal(linked.occasionTypeId, occasion.id);
});

test("disables and reactivates an occasion without changing its name", async () => {
  const occasion = await addAdminOccasionType({ name: "Housewarming" });

  for (const isActive of [false, true]) {
    const updated = await updateAdminOccasionType(occasion.id, { isActive });
    assert.deepEqual(updated, { ...occasion, isActive });

    const saved = await OccasionType.findById(occasion.id).lean();
    assert.equal(saved.isActive, isActive);
  }
});

test("rejects a duplicate rename and keeps the original occasion name", async () => {
  await addAdminOccasionType({ name: "Retirement" });
  const occasion = await addAdminOccasionType({ name: "Promotion" });

  await assert.rejects(
    () => updateAdminOccasionType(occasion.id, { name: " retirement " }),
    AdminOccasionTypeConflictError
  );

  const saved = await OccasionType.findById(occasion.id).lean();
  assert.equal(saved.name, "Promotion");
});

test("returns null when updating a missing occasion", async () => {
  const result = await updateAdminOccasionType("missing-occasion", {
    isActive: false,
  });

  assert.equal(result, null);
});

test("updating an occasion requires login and leaves it active", async () => {
  const occasion = await addAdminOccasionType({ name: "Picnic" });

  const app = express();
  app.use(express.json());
  app.use("/api/admin", adminRoutes);

  await request(app)
    .patch(`/api/admin/occasion-types/${occasion.id}`)
    .send({ isActive: false })
    .expect(401);

  const saved = await OccasionType.findById(occasion.id).lean();
  assert.equal(saved.isActive, true);
});

test("admin can update an occasion and gets 400, 409 or 404 when appropriate", async () => {
  const occasion = await addAdminOccasionType({ name: "Team dinner" });
  await addAdminOccasionType({ name: "Farewell" });

  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = { id: "admin-1", role: "admin", status: "active" };
    next();
  });
  app.use("/api/admin", adminRoutes);

  const path = `/api/admin/occasion-types/${occasion.id}`;

  const updated = await request(app)
    .patch(path)
    .send({ name: "  Team lunch  ", isActive: false })
    .expect(200);

  assert.deepEqual(updated.body, {
    success: true,
    data: { id: occasion.id, name: "Team lunch", isActive: false },
  });

  await request(app)
    .patch(path)
    .send({ name: " A " })
    .expect(400);

  await request(app)
    .patch(path)
    .send({ name: "farewell" })
    .expect(409);

  await request(app)
    .patch("/api/admin/occasion-types/missing-occasion")
    .send({ isActive: true })
    .expect(404);

  const saved = await OccasionType.findById(occasion.id).lean();
  assert.equal(saved.name, "Team lunch");
  assert.equal(saved.isActive, false);
});


