function record(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) return { ...value };
  if (value === null || value === undefined) return {};
  return { legacy_value: value };
}

function fieldText(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        return String(item.label ?? item.name ?? item.description ?? JSON.stringify(item));
      }
      return String(item);
    }).join("\n");
  }
  if (typeof value === "object") {
    const simple = value.description ?? value.text ?? value.summary ?? value.notes;
    if (simple !== undefined && simple !== null) return fieldText(simple);
    return "";
  }
  return String(value);
}

function unknownLines(value) {
  if (Array.isArray(value)) return value.filter((item) => typeof item === "string").join("\n");
  return typeof value === "string" ? value : "";
}

function splitLines(value) {
  return String(value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function toArtifactFormFields(artifact = {}) {
  const properties = record(artifact.properties);
  const visual = record(artifact.visual_design);
  const animation = record(artifact.animation_profile);
  const acquisition = record(artifact.acquisition_rules);
  const assignment = record(artifact.assignment_rules);

  return {
    propertiesDescription: fieldText(properties.description),
    visualSilhouette: fieldText(visual.silhouette),
    visualPalette: fieldText(visual.palette),
    visualSymbolism: fieldText(visual.symbolism),
    visualComposition: fieldText(visual.composition),
    animationSignature: fieldText(animation.signature_motion),
    animationDesktop: fieldText(animation.desktop),
    animationTablet: fieldText(animation.tablet),
    animationMobile: fieldText(animation.mobile),
    acquisitionDescription: fieldText(acquisition.description),
    assignmentDescription: fieldText(assignment.description),
    unknownsText: unknownLines(artifact.unknowns)
  };
}

export function buildArtifactStructuredFields(existing = {}, form = {}) {
  const properties = {
    ...record(existing.properties),
    description: String(form.propertiesDescription ?? "").trim()
  };
  const visual = {
    ...record(existing.visual_design),
    silhouette: String(form.visualSilhouette ?? "").trim(),
    palette: String(form.visualPalette ?? "").trim(),
    symbolism: String(form.visualSymbolism ?? "").trim(),
    composition: String(form.visualComposition ?? "").trim()
  };
  const animation = {
    ...record(existing.animation_profile),
    signature_motion: String(form.animationSignature ?? "").trim(),
    desktop: String(form.animationDesktop ?? "").trim(),
    tablet: String(form.animationTablet ?? "").trim(),
    mobile: String(form.animationMobile ?? "").trim()
  };
  const acquisition = {
    ...record(existing.acquisition_rules),
    description: String(form.acquisitionDescription ?? "").trim()
  };
  const assignment = {
    ...record(existing.assignment_rules),
    description: String(form.assignmentDescription ?? "").trim()
  };

  const oldUnknowns = Array.isArray(existing.unknowns)
    ? existing.unknowns.filter((item) => typeof item !== "string")
    : existing.unknowns === null || existing.unknowns === undefined
      ? []
      : [existing.unknowns];

  return {
    properties,
    visual_design: visual,
    animation_profile: animation,
    acquisition_rules: acquisition,
    assignment_rules: assignment,
    unknowns: [...oldUnknowns, ...splitLines(form.unknownsText)]
  };
}
