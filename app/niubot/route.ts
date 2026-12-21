import niubot from "../../views/niubot.html?raw";
import { renderPage } from "../../views/page";

export function GET() {
  return renderPage(niubot);
}
