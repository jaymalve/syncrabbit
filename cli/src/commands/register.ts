import inquirer from "inquirer";
import chalk from "chalk";
import { apiCall, getApiUrl } from "../api.js";
import { saveCredentials } from "../config.js";

interface RegisterResponse {
  user_id: string;
  token: string;
}

export async function registerCommand(): Promise<void> {
  const apiUrl = getApiUrl();

  const { email, password } = await inquirer.prompt([
    {
      type: "input",
      name: "email",
      message: "Email:",
      validate: (v: string) => (v.includes("@") ? true : "Enter a valid email"),
    },
    {
      type: "password",
      name: "password",
      message: "Password:",
      mask: "*",
      validate: (v: string) =>
        v.length >= 8 ? true : "Password must be at least 8 characters",
    },
  ]);

  try {
    const result = await apiCall<RegisterResponse>(
      apiUrl,
      "/api/auth/register",
      {
        method: "POST",
        body: { email, password },
      }
    );

    saveCredentials({ token: result.token, apiUrl });
    console.log(chalk.green("\nAccount created and logged in!"));
  } catch (err) {
    console.error(
      chalk.red(`\nRegistration failed: ${(err as Error).message}`)
    );
    process.exit(1);
  }
}
