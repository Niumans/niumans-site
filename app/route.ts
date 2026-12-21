import home from "../views/niumans.html?raw";
import { renderPage } from "../views/page";

export function GET() {
  return renderPage(home);
}
