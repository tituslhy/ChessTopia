import { blobStore } from "../server/blob.js";
import { sync } from "../server/sync.js";

const answer = (request: Request) => sync(request, blobStore());
export { answer as GET, answer as PUT };
