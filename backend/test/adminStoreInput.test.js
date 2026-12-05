import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AdminStoreInputError,
  parseAdminStoreInput,
} from "../src/admin/adminStoreInput.js";

const store = {
  name: " IKEA ",
  domain: "https://www.IKEA.com/",
  isActive: true,
};

test("trims the store name and normalizes the domain", () => {
  assert.deepEqual(parseAdminStoreInput(store), {
    name: "IKEA",
    domain: "ikea.com",
    isActive: true,
  });
});

test("accepts an inactive store", () => {
  const result = parseAdminStoreInput({ ...store, isActive: false });
  assert.equal(result.isActive, false);
});

test("rejects a blank store name", () => {
  assert.throws(
    () => parseAdminStoreInput({ ...store, name: "   " }),
    AdminStoreInputError
  );
});

test("rejects missing domains, invalid labels and product paths", () => {
  for (const domain of ["", "store", "shop..com", "-shop.com", "shop.com/item"]) {
    assert.throws(
      () => parseAdminStoreInput({ ...store, domain }),
      AdminStoreInputError
    );
  }
});

test("requires a boolean for isActive", () => {
  for (const isActive of [undefined, "false", 0]) {
    assert.throws(
      () => parseAdminStoreInput({ ...store, isActive }),
      AdminStoreInputError
    );
  }
});