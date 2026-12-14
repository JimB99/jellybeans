import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_BEAN_COUNT,
  DEFAULT_PAY,
  MAX_BEAN_COUNT,
  MAX_PAY,
  MIN_BEAN_COUNT,
  MIN_PAY,
  createRound,
  eat,
  formatBest,
  formatGrouped,
  formatEatenHint,
  formatMoney,
  formatOdds,
  parseBeanCount,
  parsePay,
  shouldWarnBeanCountReset,
  updateBest,
  visibleMoundSize,
  walkAway,
} from "./game.js";

describe("defaults", () => {
  it("starts a bowl of 100 beans at 10000 each", () => {
    assert.equal(DEFAULT_BEAN_COUNT, 100);
    assert.equal(DEFAULT_PAY, 10000);
    const round = createRound();
    assert.equal(round.beanCount, 100);
    assert.equal(round.pay, 10000);
    assert.equal(round.remaining, 100);
    assert.equal(round.eaten, 0);
    assert.equal(round.total, 0);
    assert.equal(round.status, "playing");
  });
});

describe("formatMoney", () => {
  it("renders 10000 as 10,000€", () => {
    assert.equal(formatMoney(10000), "10,000€");
  });

  it("renders 1 as 1€", () => {
    assert.equal(formatMoney(1), "1€");
  });

  it("renders one billion with grouping", () => {
    assert.equal(formatMoney(1_000_000_000), "1,000,000,000€");
  });
});

describe("formatOdds", () => {
  it("shows 1 in remaining beans", () => {
    assert.equal(formatOdds(76), "1 in 76");
  });

  it("shows 1 in 1 when one bean is left", () => {
    assert.equal(formatOdds(1), "1 in 1");
  });

  it("groups large remaining counts", () => {
    assert.equal(formatOdds(1000), "1 in 1,000");
  });
});

describe("formatGrouped", () => {
  it("groups thousands for settings fields", () => {
    assert.equal(formatGrouped(10000), "10,000");
    assert.equal(formatGrouped(100), "100");
    assert.equal(formatGrouped(1_000_000), "1,000,000");
    assert.equal(formatGrouped(1_000_000_000), "1,000,000,000");
  });
});

describe("visibleMoundSize", () => {
  it("shows every bean when the bowl is 200 or smaller", () => {
    assert.equal(visibleMoundSize({ remaining: 100, beanCount: 100 }), 100);
    assert.equal(visibleMoundSize({ remaining: 200, beanCount: 200 }), 200);
    assert.equal(visibleMoundSize({ remaining: 40, beanCount: 100 }), 40);
  });

  it("caps the mound at 150 when the bowl is larger than 200", () => {
    assert.equal(visibleMoundSize({ remaining: 5000, beanCount: 5000 }), 150);
    assert.equal(visibleMoundSize({ remaining: 201, beanCount: 201 }), 150);
  });

  it("thins the mound once remaining falls to 150", () => {
    assert.equal(visibleMoundSize({ remaining: 150, beanCount: 1000 }), 150);
    assert.equal(visibleMoundSize({ remaining: 149, beanCount: 1000 }), 149);
    assert.equal(visibleMoundSize({ remaining: 1, beanCount: 1000 }), 1);
  });
});

describe("formatEatenHint", () => {
  it("shows eaten out of the whole bowl", () => {
    assert.equal(formatEatenHint({ eaten: 0, beanCount: 840 }), "0 of 840 eaten");
    assert.equal(formatEatenHint({ eaten: 12, beanCount: 840 }), "12 of 840 eaten");
    assert.equal(formatEatenHint({ eaten: 210, beanCount: 10000 }), "210 of 10,000 eaten");
  });
});

describe("eat", () => {
  it("pays one bean even when that bean is poison", () => {
    const round = createRound({ beanCount: 10, pay: 10000, random: () => 0 });
    const next = eat(round);
    assert.equal(next.eaten, 1);
    assert.equal(next.total, 10000);
    assert.equal(next.remaining, 9);
    assert.equal(next.status, "dead");
  });

  it("keeps playing when the draw is not poison", () => {
    const round = createRound({ beanCount: 10, pay: 10000, random: () => 0.99 });
    const next = eat(round);
    assert.equal(next.status, "playing");
    assert.equal(next.eaten, 1);
    assert.equal(next.total, 10000);
    assert.equal(next.remaining, 9);
  });

  it("uses 1 in remaining from before the eat", () => {
    let remainingSeen;
    const round = createRound({
      beanCount: 4,
      pay: 1,
      random: () => {
        remainingSeen = 4;
        return 0.5;
      },
    });
    eat(round);
    assert.equal(remainingSeen, 4);
    const poisonThreshold = 1 / 4;
    const safe = createRound({ beanCount: 4, pay: 1, random: () => poisonThreshold });
    assert.equal(eat(safe).status, "playing");
    const poison = createRound({
      beanCount: 4,
      pay: 1,
      random: () => poisonThreshold - Number.EPSILON,
    });
    assert.equal(eat(poison).status, "dead");
  });

  it("makes the last remaining bean poison", () => {
    const round = createRound({ beanCount: 1, pay: 10, random: () => 0.999 });
    const next = eat(round);
    assert.equal(next.status, "dead");
    assert.equal(next.eaten, 1);
    assert.equal(next.total, 10);
    assert.equal(next.remaining, 0);
  });

  it("does not eat after the round has ended", () => {
    const dead = eat(createRound({ beanCount: 2, pay: 5, random: () => 0 }));
    const again = eat(dead);
    assert.equal(again.eaten, 1);
    assert.equal(again.total, 5);
    const walked = walkAway(createRound({ beanCount: 2, pay: 5, random: () => 0.9 }));
    const afterWalk = eat(walked);
    assert.equal(afterWalk.eaten, 0);
    assert.equal(afterWalk.status, "walkedAway");
  });
});

describe("walkAway", () => {
  it("ends the round and keeps the money", () => {
    let round = createRound({ beanCount: 10, pay: 10000, random: () => 0.9 });
    round = eat(round);
    round = eat(round);
    const done = walkAway(round);
    assert.equal(done.status, "walkedAway");
    assert.equal(done.total, 20000);
    assert.equal(done.eaten, 2);
  });

  it("does not walk away after death", () => {
    const dead = eat(createRound({ beanCount: 3, pay: 1, random: () => 0 }));
    assert.equal(walkAway(dead).status, "dead");
  });
});

describe("updateBest", () => {
  it("records beans walked away with", () => {
    let round = createRound({ beanCount: 100, pay: 10000, random: () => 0.9 });
    round = eat(round);
    round = eat(round);
    round = walkAway(round);
    const best = updateBest(null, round);
    assert.deepEqual(best, { eaten: 2, beanCount: 100 });
    assert.equal(formatBest(best), "2/100");
  });

  it("replaces the best only when more beans are walked away with", () => {
    const best = { eaten: 5, beanCount: 100 };
    const worse = walkAway({
      ...createRound({ beanCount: 100, pay: 1, random: () => 0.9 }),
      eaten: 4,
      total: 4,
      remaining: 96,
    });
    const better = walkAway({
      ...createRound({ beanCount: 100, pay: 1, random: () => 0.9 }),
      eaten: 6,
      total: 6,
      remaining: 94,
    });
    assert.deepEqual(updateBest(best, worse), best);
    assert.deepEqual(updateBest(best, better), { eaten: 6, beanCount: 100 });
  });

  it("does not record a death", () => {
    const best = { eaten: 3, beanCount: 8 };
    const dead = eat(createRound({ beanCount: 8, pay: 1, random: () => 0 }));
    assert.deepEqual(updateBest(best, dead), best);
    assert.equal(updateBest(null, dead), null);
  });

  it("does not record walking away with zero beans", () => {
    const round = walkAway(createRound({ beanCount: 100, pay: 10000 }));
    assert.equal(updateBest(null, round), null);
  });
});

describe("settings", () => {
  it("clamps bean count to 1..1000000", () => {
    assert.equal(parseBeanCount("0"), MIN_BEAN_COUNT);
    assert.equal(parseBeanCount("-3"), MIN_BEAN_COUNT);
    assert.equal(parseBeanCount("1"), 1);
    assert.equal(parseBeanCount("100"), 100);
    assert.equal(parseBeanCount("1,000,000"), 1_000_000);
    assert.equal(parseBeanCount("1000001"), MAX_BEAN_COUNT);
    assert.equal(parseBeanCount("abc"), null);
    assert.equal(parseBeanCount(""), null);
  });

  it("clamps pay to 1..1000000000", () => {
    assert.equal(parsePay("0"), MIN_PAY);
    assert.equal(parsePay("1"), 1);
    assert.equal(parsePay("10000"), 10000);
    assert.equal(parsePay("10,000"), 10000);
    assert.equal(parsePay("1000000001"), MAX_PAY);
    assert.equal(parsePay("nope"), null);
  });

  it("warns when changing bean count would clear an existing best", () => {
    const best = { eaten: 7, beanCount: 100 };
    assert.equal(shouldWarnBeanCountReset(best, 200), true);
    assert.equal(shouldWarnBeanCountReset(best, 100), false);
    assert.equal(shouldWarnBeanCountReset(null, 200), false);
  });
});
