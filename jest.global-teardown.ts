export default async function globalTeardown(): Promise<void> {
  // Database pools are closed by tests/helpers/close-db.ts after each test file.
}
