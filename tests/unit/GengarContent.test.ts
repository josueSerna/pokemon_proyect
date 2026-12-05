import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  GENGAR_ANIMATION_CATALOG,
  GENGAR_ANIMATION_DEFINITIONS,
  GENGAR_ANIMATION_IDS,
  GENGAR_ANIMATION_PROFILE,
  GENGAR_PROVISIONAL_ANIMATION_STATES,
} from "../../src/content/animations/gengarAnimations.ts";
import {
  GENGAR_COMBATANT_CONFIG,
  GENGAR_ID,
  GENGAR_IDENTITY,
  GENGAR_NEUTRAL_ATTACK,
} from "../../src/content/combatants/gengar.ts";
import { Combatant } from "../../src/domain/combat/model/Combatant.ts";
import { BASIC_NEUTRAL_ATTACK_ID } from "../../src/content/moves/basicNeutralAttack.ts";
import { validateNeutralAttackDefinition } from "../../src/domain/combat/actions/NeutralAttackDefinition.ts";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

test("Gengar animation sources are PNG sheets with declared frame geometry", () => {
  for (const definition of GENGAR_ANIMATION_DEFINITIONS) {
    const source = definition.spritesheet;
    assert.ok(source, `${definition.id} must declare a spritesheet`);

    const imagePath = fileURLToPath(
      new URL(`../../public${source.url}`, import.meta.url),
    );
    const image = readFileSync(imagePath);
    assert.deepEqual(
      image.subarray(0, PNG_SIGNATURE.length),
      PNG_SIGNATURE,
      `${definition.id} must reference a PNG`,
    );

    const width = image.readUInt32BE(16);
    const height = image.readUInt32BE(20);
    assert.equal(width % source.frameWidth, 0, definition.id);
    assert.equal(height % source.frameHeight, 0, definition.id);

    const sheetFrameCount =
      (width / source.frameWidth) * (height / source.frameHeight);
    const frameIndices =
      definition.frameIndices ??
      Array.from({ length: definition.frameCount }, (_value, index) => index);
    assert.equal(frameIndices.length, definition.frameCount, definition.id);
    assert.ok(
      frameIndices.every((index) => index < sheetFrameCount),
      `${definition.id} frame mapping must stay within its spritesheet`,
    );
  }
});

test("Gengar definition builds a valid combatant with its configured attack", () => {
  const gengar = new Combatant(
    {
      ...GENGAR_COMBATANT_CONFIG,
      id: GENGAR_ID,
      centerX: 300,
    },
    70,
    890,
  );
  const snapshot = gengar.snapshot();

  assert.equal(GENGAR_IDENTITY.name, "Gengar");
  assert.equal(snapshot.maxHealth, GENGAR_COMBATANT_CONFIG.maxHealth);
  assert.equal(snapshot.capabilities.canJump, true);
  assert.equal(snapshot.capabilities.canBeAerialLaunched, true);
  assert.ok(GENGAR_NEUTRAL_ATTACK.hitboxes.length > 0);
  assert.doesNotThrow(() =>
    validateNeutralAttackDefinition(GENGAR_NEUTRAL_ATTACK),
  );
});

test("Gengar state profile resolves to loaded animations and marks shield break provisional", () => {
  for (const animationId of Object.values(GENGAR_ANIMATION_PROFILE.states)) {
    assert.doesNotThrow(() => GENGAR_ANIMATION_CATALOG.get(animationId));
  }

  assert.equal(
    GENGAR_ANIMATION_PROFILE.moveAnimations[BASIC_NEUTRAL_ATTACK_ID],
    GENGAR_ANIMATION_IDS.neutralAttack,
  );
  assert.equal(
    GENGAR_ANIMATION_PROFILE.states.shieldBreak,
    GENGAR_ANIMATION_IDS.hurt,
  );
  assert.ok(GENGAR_PROVISIONAL_ANIMATION_STATES.includes("shieldBreak"));
});
