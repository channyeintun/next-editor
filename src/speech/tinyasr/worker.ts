import { expose } from "comlink";
import { createTinyAsrRecognizer } from "./recognizer";

expose(createTinyAsrRecognizer());
