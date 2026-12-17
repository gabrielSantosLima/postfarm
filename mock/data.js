/* Postfarm M2 mock — static data. No external dependencies. */
(function () {
  "use strict";

  const themes = [
    {
      id: "field-notes",
      name: "Field Notes",
      desc: "Paper · Field · Ripe",
      swatches: ["#F7F5F0", "#146B5A", "#E0A64B"]
    },
    {
      id: "ripe",
      name: "Ripe",
      desc: "Amber · Field · Clay",
      swatches: ["#F0C77E", "#146B5A", "#7A4B12"]
    },
    {
      id: "mint",
      name: "Mint Grid",
      desc: "Mist · Green · Grid",
      swatches: ["#D9E4DF", "#146B5A", "#E0A64B"]
    },
    {
      id: "night",
      name: "Night Field",
      desc: "Night · Mint · Amber",
      swatches: ["#0B0F0E", "#5FD3B4", "#F0BE72"]
    },
    {
      id: "editorial",
      name: "Editorial",
      desc: "Paper · Ink · Serif",
      swatches: ["#F7F5F0", "#101418", "#146B5A"]
    },
    {
      id: "signal",
      name: "Signal",
      desc: "White · Field · Data",
      swatches: ["#FFFFFF", "#146B5A", "#E0A64B"]
    }
  ];

  const text = (preset, x, y, w, h, body, fontSize, align) => ({
    type: "text",
    preset,
    x,
    y,
    w,
    h,
    text: body,
    fontSize,
    align: align || "left"
  });

  const chart = (x, y, w, h) => ({
    type: "chart",
    chart: "bar",
    x,
    y,
    w,
    h,
    title: "Saves by week",
    labels: ["W1", "W2", "W3", "W4"],
    values: [24, 38, 32, 52]
  });

  const image = (x, y, w, h) => ({
    type: "image",
    x,
    y,
    w,
    h,
    src: "",
    fit: "cover",
    radius: 8,
    alt: ""
  });

  const layouts = {
    cover: () => [
      text("kicker", 8, 8, 60, 5, "LINKEDIN CAROUSEL", 0.017),
      text("title", 8, 20, 82, 30, "Turn one idea into a carousel people finish.", 0.075),
      text("subtitle", 8, 54, 62, 10, "A quiet editor for creators who care about clarity, pace and a clean final export.", 0.024),
      text("pill", 8, 84, 24, 5, "postfarm.app", 0.017, "center"),
      text("page", 78, 90, 14, 4, "01 / 08", 0.016, "right")
    ],
    statement: () => [
      text("kicker", 8, 8, 60, 5, "THE PROBLEM", 0.017),
      text("title", 8, 24, 82, 38, "Most carousels explain too much.", 0.08),
      text("subtitle", 8, 66, 60, 10, "One idea per slide is a design constraint, not a limitation.", 0.024),
      text("page", 78, 90, 14, 4, "02 / 08", 0.016, "right")
    ],
    bullets: () => [
      text("kicker", 8, 8, 60, 5, "THE SYSTEM", 0.017),
      text("title", 8, 16, 80, 15, "Three moves.", 0.055),
      text("body", 8, 36, 72, 40, "01  Frame the tension\n02  Prove the shift\n03  Invite the next step", 0.03),
      text("pill", 8, 84, 24, 5, "postfarm.app", 0.017, "center"),
      text("page", 78, 90, 14, 4, "03 / 08", 0.016, "right")
    ],
    image: () => [
      text("kicker", 8, 8, 60, 5, "THE EVIDENCE", 0.017),
      image(8, 20, 84, 36),
      text("title", 8, 62, 80, 14, "Show the proof.", 0.05),
      text("subtitle", 8, 78, 64, 8, "Image + text keeps the pace human.", 0.02),
      text("page", 78, 90, 14, 4, "04 / 08", 0.016, "right")
    ],
    chart: () => [
      text("kicker", 8, 8, 60, 5, "THE DATA", 0.017),
      text("title", 8, 14, 80, 12, "Saves went up 38%.", 0.05),
      chart(8, 28, 84, 48),
      text("subtitle", 8, 82, 70, 8, "One number, one takeaway.", 0.018),
      text("page", 78, 90, 14, 4, "05 / 08", 0.016, "right")
    ],
    quote: () => [
      text("kicker", 8, 8, 60, 5, "A QUIET IDEA", 0.017),
      text("quote", 8, 22, 84, 42, "“Clarity is a feature, not a style.”", 0.065),
      text("caption", 8, 72, 60, 8, "— Postfarm notes", 0.02),
      text("page", 78, 90, 14, 4, "06 / 08", 0.016, "right")
    ],
    cta: () => [
      text("kicker", 8, 8, 60, 5, "NEXT STEP", 0.017),
      text("title", 8, 20, 82, 28, "Build yours in ten minutes.", 0.075),
      text("subtitle", 8, 52, 64, 10, "Start with one idea. Let the theme do the rest.", 0.024),
      text("pill", 8, 76, 30, 5, "postfarm.app", 0.017, "center"),
      text("page", 78, 90, 14, 4, "07 / 08", 0.016, "right")
    ]
  };

  window.POSTFARM = { themes, layouts };
})();
