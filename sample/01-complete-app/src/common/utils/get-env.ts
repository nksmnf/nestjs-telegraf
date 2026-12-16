export function getEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Set ${name} in .env, see .env.example`);
  }
  return value;
}
