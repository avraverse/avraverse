import { StorageError } from "./storage-error";

/** Waits for a record that is nice to have: when the storage fails, the main change still counts. */
export const bestEffort = async (saving: Promise<void>): Promise<void> => {
  try {
    await saving;
  } catch (error) {
    if (!(error instanceof StorageError)) throw error;
  }
};
