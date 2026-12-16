import { createServerEntry, createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";

const handleRequest = createStartHandler(defaultStreamHandler);

export default createServerEntry({
  async fetch(request, options) {
    try {
      return await handleRequest(request, options);
    } catch (error) {
      if (request.signal.aborted && error === request.signal.reason) {
        return new Response(null, { status: 499 });
      }
      throw error;
    }
  },
});
