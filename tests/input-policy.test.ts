import { describe, expect, it, vi } from "vitest";
import {
  resolveEligibleSurface,
  routeBlurOrHidden,
  routeKeyDown,
  routeKeyUp,
  type KeyEventDescriptor,
  type OverlayRegistration,
  type TargetDescriptor,
  type TimerSurfaceRegistration,
} from "../src/input/policy";

function makeKey(overrides: Partial<KeyEventDescriptor> = {}): KeyEventDescriptor {
  return {
    code: "Space",
    key: " ",
    repeat: false,
    isComposing: false,
    keyCode: 32,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    timeStamp: 100,
    ...overrides,
  };
}

function makeSurface(
  id: string,
  overrides: Partial<TimerSurfaceRegistration> = {},
): TimerSurfaceRegistration {
  return {
    id,
    mode: "solo",
    root: null,
    visible: true,
    ready: true,
    phase: "idle",
    allowCancel: true,
    onPress: vi.fn(),
    onRelease: vi.fn(),
    onCancelPreStart: vi.fn(),
    onCancelAttempt: vi.fn(),
    onEscape: vi.fn(),
    onWakeTick: vi.fn(),
    ...overrides,
  };
}

function bgTarget(overrides: Partial<TargetDescriptor> = {}): TargetDescriptor {
  return {
    insideEditable: false,
    insideNativeControl: false,
    insideDialog: false,
    insideSurfaceRoot: false,
    isSurfaceRoot: false,
    ...overrides,
  };
}

describe("Central input routing policy", () => {
  it("resolves only visible eligible surface and blocks when modals/overlays are open", () => {
    const solo = makeSurface("solo-timer", { visible: false, ready: true });
    const challenge = makeSurface("race-timer-challenge", {
      mode: "challenge",
      visible: true,
      ready: true,
    });
    expect(resolveEligibleSurface([solo, challenge], [], false)?.id).toBe(
      "race-timer-challenge",
    );

    const overlay: OverlayRegistration = { id: "settings", close: vi.fn() };
    expect(resolveEligibleSurface([solo, challenge], [overlay], false)).toBeNull();
    expect(resolveEligibleSurface([solo, challenge], [], true)).toBeNull();
  });

  it("ignores repeated Space keydown and routes keyup exclusively to the press owner", () => {
    const solo = makeSurface("solo-timer", { visible: true, ready: true });
    const exec = makeSurface("execution-timer", {
      mode: "execution",
      visible: false,
      ready: false,
    });

    const first = routeKeyDown(
      makeKey(),
      [solo, exec],
      [],
      false,
      null,
      () => bgTarget(),
    );
    expect(first.outcome).toEqual({
      type: "press-start-or-stop",
      consumed: true,
      surfaceId: "solo-timer",
      claimKey: "Space",
    });
    expect(first.nextHeldKeyOwner).toEqual({
      surfaceId: "solo-timer",
      code: "Space",
    });

    // Repeat is consumed without changing owner
    const rep = routeKeyDown(
      makeKey({ repeat: true }),
      [solo, exec],
      [],
      false,
      first.nextHeldKeyOwner,
      () => bgTarget(),
    );
    expect(rep.outcome.consumed).toBe(true);
    expect(rep.nextHeldKeyOwner).toEqual(first.nextHeldKeyOwner);

    // Even if visibility switches to exec mid-hold, keyup still goes to solo-timer
    const up = routeKeyUp("Space", first.nextHeldKeyOwner);
    expect(up.outcome).toEqual({
      type: "release-key",
      consumed: true,
      surfaceId: "solo-timer",
    });
    expect(up.nextHeldKeyOwner).toBeNull();
  });

  it("preserves Space ownership if Enter is pressed, and leaves modifier shortcuts alone", () => {
    const solo = makeSurface("solo-timer", { phase: "ready" });
    const owner = { surfaceId: solo.id, code: "Space" } as const;
    const target = () => bgTarget({ isSurfaceRoot: true });
    const enter = routeKeyDown(
      makeKey({ code: "Enter", key: "Enter" }), [solo], [], false, owner, target,
    );
    expect(enter.outcome).toEqual({
      type: "press-start-or-stop", consumed: true, surfaceId: solo.id, claimKey: null,
    });
    expect(enter.nextHeldKeyOwner).toBe(owner);
    expect(routeKeyUp("Enter", owner).outcome.consumed).toBe(false);
    expect(routeKeyUp("Space", owner).outcome.consumed).toBe(true);

    for (const key of [
      makeKey({ ctrlKey: true }), makeKey({ metaKey: true, repeat: true }),
      makeKey({ isComposing: true }), makeKey({ altKey: true }),
    ]) {
      expect(routeKeyDown(key, [solo], [], false, owner, target)).toEqual({
        outcome: { type: "none", consumed: false }, nextHeldKeyOwner: owner,
      });
    }
  });

  it("keeps Tab accessible, routes Escape to top overlay first, and enforces non-cancelling Battle/Ghost/Challenge modes", () => {
    const solo = makeSurface("solo-timer", { phase: "running", allowCancel: true });
    const tab = routeKeyDown(
      makeKey({ code: "Tab", key: "Tab", keyCode: 9 }),
      [solo],
      [],
      false,
      null,
      () => bgTarget(),
    );
    expect(tab.outcome).toEqual({ type: "none", consumed: false });

    // Modal Escape closes top overlay without cancelling underlying timer
    const overlays: OverlayRegistration[] = [
      { id: "first", close: vi.fn() },
      { id: "top", close: vi.fn() },
    ];
    const escModal = routeKeyDown(
      makeKey({ code: "Escape", key: "Escape", keyCode: 27 }),
      [solo],
      overlays,
      true,
      null,
      () => bgTarget(),
    );
    expect(escModal.outcome).toEqual({
      type: "close-top-overlay",
      consumed: true,
      overlayId: "top",
    });

    // Battle Escape triggers escape-surface instead of cancel-attempt
    const battle = makeSurface("race-timer-battle", {
      mode: "battle",
      phase: "running",
      allowCancel: false,
    });
    const escBattle = routeKeyDown(
      makeKey({ code: "Escape", key: "Escape", keyCode: 27 }),
      [battle],
      [],
      false,
      null,
      () => bgTarget(),
    );
    expect(escBattle.outcome).toEqual({
      type: "escape-surface",
      consumed: true,
      surfaceId: "race-timer-battle",
    });
  });

  it("activates Enter only when focused directly on the timer surface and protects controls/inputs", () => {
    const solo = makeSurface("solo-timer");
    const enterBg = routeKeyDown(
      makeKey({ code: "Enter", key: "Enter", keyCode: 13 }),
      [solo],
      [],
      false,
      null,
      () => bgTarget({ isSurfaceRoot: false }),
    );
    expect(enterBg.outcome.consumed).toBe(false);

    const enterFace = routeKeyDown(
      makeKey({ code: "Enter", key: "Enter", keyCode: 13 }),
      [solo],
      [],
      false,
      null,
      () => bgTarget({ isSurfaceRoot: true, insideSurfaceRoot: true }),
    );
    expect(enterFace.outcome).toEqual({
      type: "press-start-or-stop",
      consumed: true,
      surfaceId: "solo-timer",
      claimKey: "Enter",
    });

    const spaceOnButton = routeKeyDown(
      makeKey(),
      [solo],
      [],
      false,
      null,
      () => bgTarget({ insideNativeControl: true }),
    );
    expect(spaceOnButton.outcome.consumed).toBe(false);

    const spaceOnInput = routeKeyDown(
      makeKey(),
      [solo],
      [],
      false,
      null,
      () => bgTarget({ insideEditable: true }),
    );
    expect(spaceOnInput.outcome.consumed).toBe(false);

    const running = makeSurface("solo-timer", { phase: "running" });
    const stopOnProtected = routeKeyDown(
      makeKey({ code: "KeyJ", key: "j", keyCode: 74 }),
      [running],
      [],
      false,
      null,
      () => bgTarget({ insideNativeControl: true }),
    );
    expect(stopOnProtected.outcome.consumed).toBe(false);
  });

  it("cancels unfinished pre-start holds on blur/hidden while preserving running/inspecting attempts", () => {
    const arming = makeSurface("solo-timer", { phase: "ready" });
    const blurArming = routeBlurOrHidden([arming], {
      surfaceId: "solo-timer",
      code: "Space",
    });
    expect(blurArming.outcome).toEqual({
      type: "cancel-prestart",
      consumed: true,
      surfaceId: "solo-timer",
    });
    expect(blurArming.nextHeldKeyOwner).toBeNull();

    const running = makeSurface("solo-timer", { phase: "running" });
    const blurRunning = routeBlurOrHidden([running], {
      surfaceId: "solo-timer",
      code: "Space",
    });
    expect(blurRunning.outcome).toEqual({ type: "none", consumed: false });
    expect(blurRunning.nextHeldKeyOwner).toBeNull();
  });
});
