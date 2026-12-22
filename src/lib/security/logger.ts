import { redactDeep } from "./redactor";

type LogLevel = "debug" | "info" | "warn" | "error";

class SafeLogger {
  private formatArgs(args: unknown[]): unknown[] {
    return args.map((arg) => redactDeep(arg));
  }

  public debug(...args: unknown[]): void {
    if (process.env.NODE_ENV !== "production") {
      console.info("[DEBUG]", ...this.formatArgs(args));
    }
  }

  public info(...args: unknown[]): void {
    console.info("[INFO]", ...this.formatArgs(args));
  }

  public warn(...args: unknown[]): void {
    console.warn("[WARN]", ...this.formatArgs(args));
  }

  public error(...args: unknown[]): void {
    console.error("[ERROR]", ...this.formatArgs(args));
  }

  public log(level: LogLevel, ...args: unknown[]): void {
    switch (level) {
      case "debug":
        this.debug(...args);
        break;
      case "info":
        this.info(...args);
        break;
      case "warn":
        this.warn(...args);
        break;
      case "error":
        this.error(...args);
        break;
    }
  }
}

export const safeLogger = new SafeLogger();
