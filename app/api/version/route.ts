import { appRelease } from "../../lib/release";

export function GET(){
  return Response.json({release:appRelease},{headers:{"Cache-Control":"no-store"}});
}
