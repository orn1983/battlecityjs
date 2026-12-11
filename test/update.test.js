"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function game() {
    const keys = new Set();
    const dts = [];
    let renders = 0;
    let reason;
    const context = vm.createContext({
        console: { log() {} },
        window: { requestAnimationFrame() {} },
        g_canvas: { width: 600, height: 600 },
        g_gridSize: 26,
        g_ctx: {},
        spatialManager: { getNewSpatialID() {}, register() {}, unregister() {} },
        spriteManager: { spriteTerrain() {}, spriteStructure() {} },
        g_SFX: { request() {} },
        eatKey: key => keys.delete(key),
        gatherInputs() {},
        render() { renders++; },
        handleSFXtoggles() {},
        playSounds() {},
        entityManager: { KILL_ME_NOW: -1 },
        updateSimulation(du) {
            dts.push(du);
            terrain.update(du);
            powerup.update(du);
            if (reason === undefined &&
                effect.update(du) === context.entityManager.KILL_ME_NOW) {
                reason = dts.length;
            }
        },
    });
    for (const file of ["consts", "Entity", "Terrain", "Powerup", "Effect", "update", "main"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file + ".js"), "utf8"), context);
    }
    const terrain = new context.Terrain({ type: context.consts.TERRAIN_WATER });
    const powerup = new context.Powerup({ type: context.consts.POWERUP_HELMET });
    const effect = new context.Effect({ type: context.consts.EFFECT_LARGEEXPLOSION });
    const at = ms => context.main.iter(ms);
    return {
        at,
        press: key => keys.add(key.charCodeAt(0)),
        dts,
        snapshot: () => ({
            ticks: dts.length, renders, waterFrame: terrain.animationFrame,
            powerupVisible: powerup.displayFrame, effectEndedAt: reason,
        }),
    };
}

test("animation and effect lifetimes are independent of display refresh", () => {
    for (const hz of [30, 60, 120, 144]) {
        const g = game();
        for (let frame = 0; frame <= hz / 2; frame++) {
            g.at(frame * 1000 / hz);
        }
        assert.deepEqual(g.snapshot(), {
            ticks: 30, renders: hz / 2 + 1, waterFrame: 1,
            powerupVisible: true, effectEndedAt: 12,
        }, hz + " Hz");
        assert.ok(g.dts.every(du => du === 1));
    }
});

test("uneven frames preserve fractional ticks", () => {
    const g = game();
    for (const time of [0, 4, 11, 40, 44, 65, 75, 100]) g.at(time);
    assert.equal(g.snapshot().ticks, 6);
    assert.equal(g.snapshot().renders, 8);
});

test("pause freezes animations; stepping advances exactly one tick", () => {
    const g = game();
    g.at(0);
    g.at(1000 / 60);
    g.press("P");
    g.at(1000);
    g.at(2000);
    assert.equal(g.snapshot().ticks, 1);
    g.press("O");
    g.at(3000);
    g.at(3010);
    assert.deepEqual(g.dts, [1, 1]);
    g.press("P");
    g.at(4000);
    g.at(4000 + 1000 / 60);
    assert.deepEqual(g.dts, [1, 1, 1]);
});

test("a background-tab gap cannot fast-forward animations or movement", () => {
    const g = game();
    g.at(0);
    g.at(10000);
    assert.deepEqual(g.dts, [1]);
    assert.equal(g.snapshot().renders, 2);
});
