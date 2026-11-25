async (page) => {
  const response = await page.request.get(
    "http://127.0.0.1:4000/api/v1/reader/works/p07-proof-manga/chapters/1/progress",
  );
  return { status: response.status(), headers: response.headers() };
};
