import * as repositories from "./repositories";

// Stable application-facing boundary. Feature services should depend on this
// module rather than importing the Supabase client directly.
export const dataLayer = repositories;
