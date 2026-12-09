import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BbcodeRenderer } from "@/components/shared/BbcodeRenderer";

function render(content: string) {
  return renderToStaticMarkup(<BbcodeRenderer content={content} />);
}

describe("BbcodeRenderer", () => {
  it("renders osu-style box, centre, and size tags", () => {
    const html = render(
      "[box=About][centre][size=150]Hello[/size][/centre][/box]"
    );
    expect(html).toContain("About");
    expect(html).toContain("text-center");
    expect(html).toContain("font-size:150%");
    expect(html).not.toContain("[box=");
    expect(html).not.toContain("[size=");
  });

  it("renders imagemap images and clickable regions", () => {
    const html = render(
      "[imagemap]\nhttps://example.com/map.png\n10 20 30 40 https://example.com/u Alice\n[/imagemap]"
    );
    expect(html).toContain('src="https://example.com/map.png"');
    expect(html).toContain('href="https://example.com/u"');
    expect(html).toContain("left:10%");
    expect(html).toContain("width:30%");
    expect(html).toContain("Alice");
  });

  it("keeps rendering inner tags when a box is unclosed", () => {
    const html = render("[box=][centre][size=150]Hi[/size][/centre]");
    expect(html).toContain("text-center");
    expect(html).toContain("font-size:150%");
    expect(html).not.toContain("[box=");
  });

  it("does not render unsafe image or link URLs", () => {
    const html = render(
      "[img]javascript:alert(1)[/img][url=javascript:alert(2)]click[/url]"
    );
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<a");
  });
});
