import inquirer from "inquirer";
import chalk from "chalk";
import { apiCall, getApiUrl } from "../api.js";
import { saveCredentials } from "../config.js";

interface LoginResponse {
  token: string;
}

export async function loginCommand(): Promise<void> {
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
      validate: (v: string) => (v.length >= 1 ? true : "Password is required"),
    },
  ]);

  try {
    const result = await apiCall<LoginResponse>(apiUrl, "/api/auth/login", {
      method: "POST",
      body: { email, password },
    });

    saveCredentials({ token: result.token, apiUrl });
    console.log(chalk.green("\nLogged in successfully!"));
  } catch (err) {
    console.error(chalk.red(`\nLogin failed: ${(err as Error).message}`));
    process.exit(1);
  }
}
