import fs from "fs";
import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setCodec("h264");
Config.setCrf(18);
Config.setOverwriteOutput(true);

// Use the installed Chrome on macOS; elsewhere Remotion downloads its own headless Chrome.
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
if (fs.existsSync(CHROME)) Config.setBrowserExecutable(CHROME);
