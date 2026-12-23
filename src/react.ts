/** A React element, such as `<Welcome name="Jane" />`; described here so that the SDK needs no React of its own. */
export interface ReactElement {
  type: unknown;
  props: unknown;
  key: string | null;
}

/**
 * `T` where `html` can be a React component instead, given as `react`. The SDK renders it with
 * `@react-email/render`, which you install next to it, and makes the plain text from it too unless
 * `text` is given.
 */
export type WithReact<T> = T extends (infer E)[] ? WithReact<E>[] : T & { react?: ReactElement };

type Content = { react?: ReactElement; html?: string; text?: string };

/** The parameters as the API takes them: `react` rendered to `html` and `text`. */
export async function rendered<T>(params: WithReact<T>): Promise<T> {
  if (Array.isArray(params)) return Promise.all(params.map((p) => rendered(p))) as Promise<T>;
  const { react, ...rest } = params as Content;
  if (!react) return rest as T;
  let render: (element: ReactElement, options?: { plainText: boolean }) => Promise<string>;
  try {
    // @ts-ignore: an optional peer dependency, not installed here
    ({ render } = await import("@react-email/render"));
  } catch (cause) {
    throw new Error("Postilon: `react` needs the @react-email/render package. Install it with: npm install @react-email/render", { cause });
  }
  return { ...rest, html: await render(react), text: rest.text ?? (await render(react, { plainText: true })) } as T;
}
