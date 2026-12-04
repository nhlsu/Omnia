
import { readFile, writeFile } from "node:fs/promises";
import crypto from "node:crypto";

const envExamplePath = new URL(
  "../.env.example",
  import.meta.url
);

const envPath = new URL(
  "../.env",
  import.meta.url
);

const SECRET_PLACEHOLDER =
  "REPLACE_WITH_A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS";

async function setupLocal() {
  try {
    // 1. Check whether the local environment file exists
    try {
      await readFile(envPath);

      console.log(
        "Local .env already exists. No changes made."
      );

      return;

    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }

    // 2. Read the environment template
    const template = await readFile(
      envExamplePath,
      "utf8"
    );

    // 3. Validate the JWT secret placeholder
    if (
      !template.includes(
        `SESSION_SECRET=${SECRET_PLACEHOLDER}`
      )
    ) {
      throw new Error(
        "JWT secret placeholder is missing."
      );
    }

    // 4. Generate a secure random JWT secret
    const secret = crypto
      .randomBytes(48)
      .toString("hex");

    // 5. Replace the placeholder
    const configuration = template.replace(
      `SESSION_SECRET=${SECRET_PLACEHOLDER}`,
      `SESSION_SECRET=${secret}`
    );

    // 6. Create the local environment file
    try {
      await writeFile(
        envPath,
        configuration,
        {
          encoding: "utf8",
          flag: "wx",
          mode: 0o600,
        }
      );

    } catch (error) {
      if (error.code === "EEXIST") {
        console.log(
          "Local .env already exists. No changes made."
        );

        return;
      }

      throw error;
    }

    // 7. Display setup instructions
    console.log("Local .env created successfully.");
    console.log("Secure JWT secret generated.");
    console.log("Next steps:");
    console.log("1. Configure MONGODB_URI privately.");
    console.log("2. Run npm run dev.");
    console.log("3. Never commit your .env file.");

  } catch (error) {
    console.error("Local setup failed:", error.message);

    process.exitCode = 1;
  }
}

await setupLocal();
