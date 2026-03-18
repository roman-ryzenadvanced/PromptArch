import ModelAdapter from "./model-adapter";
import { OpenRouterService } from "./openrouter";

const adapter = new ModelAdapter();

adapter["qwenService"]["initialize"]?.();

export default adapter;
