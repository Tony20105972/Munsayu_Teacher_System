import { seedAuthFixtures } from "./helpers/seed";

export default async function globalSetup() {
  const cleanup = await seedAuthFixtures();
  return cleanup;
}
