import "dotenv/config";
import { getFirebaseAuth } from "../shared/config/firebase";

async function main() {
  const auth = getFirebaseAuth();
  let pageToken: string | undefined;

  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const u of page.users) {
      console.log(`${u.email}\t${u.uid}\trolId=${u.customClaims?.rolId ?? "sin rol"}`);
    }
    pageToken = page.pageToken;
  } while (pageToken);
}

main().catch(console.error);