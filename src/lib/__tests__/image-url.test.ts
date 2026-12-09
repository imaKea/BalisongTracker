import { describe, expect, it } from "vitest";
import { getImageSrc, isGoogleFormsImageUrl } from "../images/url";

describe("isGoogleFormsImageUrl", () => {
  it("recognizes Google Forms image URLs before and after redirect", () => {
    expect(
      isGoogleFormsImageUrl(
        "https://docs.google.com/forms-images-rt/example=w740"
      )
    ).toBe(true);
    expect(
      isGoogleFormsImageUrl(
        "https://lh7-rt.googleusercontent.com/rd-forms-images-rt/example=w740"
      )
    ).toBe(true);
  });

  it("does not bypass optimization for other or invalid image URLs", () => {
    expect(
      isGoogleFormsImageUrl("https://images.example.com/forms-images-rt/image")
    ).toBe(false);
    expect(isGoogleFormsImageUrl("not a URL")).toBe(false);
  });

  it("proxies Google Forms images through the same origin", () => {
    const src = "https://docs.google.com/forms-images-rt/example=w740";
    expect(getImageSrc(src)).toBe(
      `/api/images/google-form?url=${encodeURIComponent(src)}`
    );
    expect(getImageSrc("https://images.example.com/image.jpg")).toBe(
      "https://images.example.com/image.jpg"
    );
  });
});
