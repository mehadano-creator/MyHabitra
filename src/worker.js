export default {
  async fetch(request) {
    return new Response('Hello World!', { status: 200 });
  },
};
