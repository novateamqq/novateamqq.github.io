"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

test("artifact editor shows readable descriptions from structured fields", async () => {
  const model = await import("../artifact-form-model.mjs");
  const fields = model.toArtifactFormFields({
    properties: { description: "Допомагає зберегти сигнал", retained_property: "keep" },
    visual_design: { silhouette: "Три вкладені кільця", palette: ["синій", "золото"], symbolism: "Пошук" },
    animation_profile: { signature_motion: "Кільця рухаються окремо", desktop: "Повна", tablet: "Збалансована", mobile: "Полегшена" },
    acquisition_rules: { description: "Відкрити через експедицію", hidden_rule: true },
    assignment_rules: { description: "Можна видавати кільком учасникам" },
    unknowns: ["Чому ядро світиться лише вночі?", { legacy_question_id: 7 }]
  });

  assert.equal(fields.propertiesDescription, "Допомагає зберегти сигнал");
  assert.equal(fields.visualSilhouette, "Три вкладені кільця");
  assert.equal(fields.visualPalette, "синій\nзолото");
  assert.equal(fields.animationMobile, "Полегшена");
  assert.equal(fields.acquisitionDescription, "Відкрити через експедицію");
  assert.equal(fields.unknownsText, "Чому ядро світиться лише вночі?");
});

test("editing an artifact preserves additional structured fields not shown in the form", async () => {
  const model = await import("../artifact-form-model.mjs");
  const existing = {
    properties: { description: "Old", energy_cost: 2, custom: { level: 3 } },
    visual_design: { silhouette: "Сфера", hidden_layer: "spiral-7" },
    animation_profile: { desktop: "Full", experimental_mode: true },
    acquisition_rules: { description: "Old rule", proof_required: true },
    assignment_rules: { description: "Old assignment", max_holders: 4 },
    unknowns: ["Old question", { source: "legacy", id: 28 }]
  };
  const output = model.buildArtifactStructuredFields(existing, {
    propertiesDescription: "New description",
    visualSilhouette: "New silhouette",
    visualPalette: "#64dce8, #f2d58b",
    visualSymbolism: "Пам'ять",
    visualComposition: "Ядро у центрі",
    animationSignature: "Два незалежні рухи",
    animationDesktop: "Більше частинок",
    animationTablet: "Менше частинок",
    animationMobile: "Мінімальне світіння",
    acquisitionDescription: "Виконати умову",
    assignmentDescription: "Індивідуальне або спільне",
    unknownsText: "Нове питання\nЩе одна гіпотеза"
  });

  assert.equal(output.properties.description, "New description");
  assert.equal(output.properties.energy_cost, 2);
  assert.deepEqual(output.properties.custom, { level: 3 });
  assert.equal(output.visual_design.hidden_layer, "spiral-7");
  assert.equal(output.animation_profile.experimental_mode, true);
  assert.equal(output.acquisition_rules.proof_required, true);
  assert.equal(output.assignment_rules.max_holders, 4);
  assert.deepEqual(output.unknowns, [
    { source: "legacy", id: 28 },
    "Нове питання",
    "Ще одна гіпотеза"
  ]);
});

test("empty optional fields do not erase legacy values outside editable fields", async () => {
  const model = await import("../artifact-form-model.mjs");
  const output = model.buildArtifactStructuredFields({
    properties: "legacy scalar",
    visual_design: null,
    animation_profile: ["legacy", "animation"],
    acquisition_rules: null,
    assignment_rules: null,
    unknowns: null
  }, {});

  assert.deepEqual(output.properties, { legacy_value: "legacy scalar", description: "" });
  assert.deepEqual(output.visual_design, { silhouette: "", palette: "", symbolism: "", composition: "" });
  assert.deepEqual(output.animation_profile.legacy_value, ["legacy", "animation"]);
  assert.deepEqual(output.unknowns, []);
});
