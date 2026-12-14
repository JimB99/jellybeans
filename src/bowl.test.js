import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_DRAW,
  createPile,
  hitTest,
  inBowl,
  pointInBean,
  removeBean,
} from "./bowl.js";

function seeded(seed) {
  return function random() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe("createPile", () => {
  it("draws every bean for a typical bowl", () => {
    const pile = createPile({ count: 840, width: 720, height: 520, random: seeded(1) });
    assert.equal(pile.beans.length, 840);
  });

  it("packs a single bean", () => {
    const pile = createPile({ count: 1, width: 400, height: 400, random: seeded(2) });
    assert.equal(pile.beans.length, 1);
    assert.ok(pile.beans[0].radius > 0);
  });

  it("keeps beans inside the bowl", () => {
    const pile = createPile({ count: 150, width: 800, height: 560, random: seeded(3) });
    for (const bean of pile.beans) {
      assert.ok(inBowl(pile.bowl, bean.x, bean.y), `bean ${bean.id} outside bowl`);
    }
  });

  it("keeps bean size similar for small and large piles", () => {
    const small = createPile({ count: 8, width: 720, height: 520, random: seeded(21) });
    const large = createPile({ count: 80, width: 720, height: 520, random: seeded(22) });
    const mean = (pile) => pile.beans.reduce((sum, bean) => sum + bean.radius, 0) / pile.beans.length;
    const ratio = mean(small) / mean(large);
    assert.ok(ratio > 0.7 && ratio < 1.65, ratio);
  });

  it("clusters few beans in a smaller patch than a full bowl", () => {
    const small = createPile({ count: 8, width: 720, height: 520, random: seeded(23) });
    const large = createPile({ count: 80, width: 720, height: 520, random: seeded(24) });
    const widthOf = (pile) => {
      const xs = pile.beans.map((bean) => bean.x);
      return Math.max(...xs) - Math.min(...xs);
    };
    assert.ok(widthOf(small) < widthOf(large) * 0.72, `${widthOf(small)} vs ${widthOf(large)}`);
  });

  it("scatters beans instead of lining them up in rings", () => {
    const pile = createPile({ count: 80, width: 720, height: 520, random: seeded(25) });
    const { cx, cy } = pile.bowl;
    const radii = new Set(
      pile.beans.map((bean) => Math.round(Math.hypot(bean.x - cx, bean.y - cy) / 8)),
    );
    assert.ok(radii.size >= 8, `only ${radii.size} radius buckets`);
  });

  it("caps only extreme bowls", () => {
    const pile = createPile({ count: 100_000, width: 800, height: 560, random: seeded(26) });
    assert.equal(pile.beans.length, MAX_DRAW);
  });
});

describe("jellybean silhouette", () => {
  it("is an elongated jellybean, not a round candy", () => {
    const pile = createPile({ count: 40, width: 600, height: 480, random: seeded(4) });
    for (const bean of pile.beans) {
      assert.ok(bean.rx / bean.ry >= 1.5, `aspect ${bean.rx / bean.ry}`);
    }
  });

  it("hits along the bean and misses beside the waist", () => {
    const bean = { x: 100, y: 80, rotation: 0, bend: 0, rx: 20, ry: 10 };
    assert.equal(pointInBean(bean, 100, 80), true);
    assert.equal(pointInBean(bean, 118, 80), true);
    assert.equal(pointInBean(bean, 100, 92), false);
  });
});

describe("hitTest", () => {
  it("returns only the topmost bean at a point", () => {
    const beans = [
      { id: 1, x: 100, y: 80, z: 0.1, rotation: 0, bend: 0, rx: 20, ry: 10 },
      { id: 2, x: 100, y: 80, z: 0.9, rotation: 0, bend: 0, rx: 20, ry: 10 },
    ];
    assert.equal(hitTest(beans, 100, 80).id, 2);
  });

  it("misses empty space", () => {
    const pile = createPile({ count: 8, width: 500, height: 400, random: seeded(5) });
    assert.equal(hitTest(pile.beans, 2, 2), null);
  });
});

describe("removeBean", () => {
  it("removes the clicked bean", () => {
    const pile = createPile({ count: 20, width: 500, height: 400, random: seeded(6) });
    const id = pile.beans[3].id;
    const next = removeBean(pile, id);
    assert.equal(next.beans.length, 19);
    assert.equal(next.beans.some((bean) => bean.id === id), false);
  });

  it("leaves other beans in place when one is eaten", () => {
    const pile = createPile({ count: 40, width: 600, height: 480, random: seeded(11) });
    const before = new Map(pile.beans.map((bean) => [bean.id, { x: bean.x, y: bean.y, color: bean.color }]));
    const removed = pile.beans[7].id;
    const next = removeBean(pile, removed);
    assert.equal(next.beans.length, 39);
    for (const bean of next.beans) {
      const prev = before.get(bean.id);
      assert.equal(bean.x, prev.x);
      assert.equal(bean.y, prev.y);
      assert.equal(bean.color, prev.color);
    }
  });
});
