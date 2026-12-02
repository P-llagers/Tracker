/** URL helpers shared by server and client code. */
export const projectPath = (projectId: number, sub = "") => `/p/${projectId}${sub}`;
export const itemPath = (projectId: number, itemId: number) => `/p/${projectId}/items/${itemId}`;
