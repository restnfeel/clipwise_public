export class BlogPublishError extends Error {
  constructor(public code: string, message: string, public status: number, public completed: string[] = []) {
    super(message);
  }
}
