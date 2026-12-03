const OPEN_WATER_IDS = new Set([
  'longtail_tuna', 'yellowfin_tuna', 'bigeye_tuna', 'albacore', 'southern_bluefin_tuna',
  'swordfish', 'striped_marlin', 'black_marlin', 'sailfish', 'wahoo', 'mahi_mahi',
]);
const STRUCTURE_RUNNERS = new Set([
  'yellowtail_kingfish', 'giant_trevally', 'mangrove_jack', 'black_jewfish',
  'samsonfish', 'mulloway', 'cobia', 'coral_trout', 'rankin_cod', 'red_emperor',
]);
const SHARKS = new Set([
  'bronze_whaler', 'australian_blacktip_shark', 'gummy_shark', 'spotted_wobbegong', 'port_jackson_shark',
]);

function choose(options, random = Math.random) {
  return options[Math.min(options.length - 1, Math.floor(Math.max(0, Math.min(0.999999, random())) * options.length))];
}

function getHabitatContext(species, random) {
  const tags = new Set(species?.tags || []);
  if (['mulloway', 'mangrove_jack', 'black_jewfish'].includes(species?.id)) {
    return choose([
      'It hugged the channel and made for the nearest pylon, jetty pile or submerged timber, trying to get the line around hard cover.',
      'It drove for the estuary structure, turning around a piling or snag before you could steer it clear.',
      'It kept low and used the channel edge and nearby structure to rub the line against a hard surface.',
    ], random);
  }
  if (['yellowtail_kingfish', 'giant_trevally', 'samsonfish', 'cobia'].includes(species?.id)) {
    return choose([
      'It made a brutal run for the nearest reef edge, bommie or submerged structure.',
      'It turned sharply and tried to use the reef or nearby structure to its advantage.',
      'It powered down towards the reef line, putting your tackle at risk of being rubbed across hard cover.',
    ], random);
  }
  if (tags.has('reef') || tags.has('rocky_reef')) {
    return choose([
      'It powered back over the reef edge, where coral heads and broken rock gave it something to rub the line against.',
      'It dived straight for the bommie and tried to bury itself in the rough coral and reef rubble.',
      'It hugged the reef, forcing the line across sharp coral and submerged rock as it tried to shake free.',
    ], random);
  }
  if (tags.has('structure')) {
    return choose([
      'It turned hard for nearby structure and wrapped the line around a pylon or submerged piling.',
      'It made a determined run for the nearest jetty piles, rubbing the line against the structure as it went.',
      'It tried to use the mooring and nearby structure to its advantage, taking the line around a hard edge.',
    ], random);
  }
  if (tags.has('rocky_edges') || tags.has('headlands')) {
    return choose([
      'It surged towards the rocky edge, dragging the line across a submerged ledge.',
      'It drove for the base of the headland, where rough rock can quickly scuff light tackle.',
      'It ran along the rock wall and the line scraped against the uneven ledge below the surface.',
    ], random);
  }
  if (tags.has('drop_offs') || tags.has('estuary')) {
    return choose([
      'It stayed low and drove for the channel drop-off, with the line scraping along the rough bottom.',
      'It surged along the edge of the channel towards shell, oyster and submerged timber.',
      'It hugged the bottom and used the deeper channel edge to make one last hard run.',
    ], random);
  }
  if (tags.has('sand_flats') || tags.has('beach')) {
    return choose([
      'It stayed low over the sand and cut across a shell-grit patch near the drop-off.',
      'It powered along the bottom, keeping your line tight against shell and rough seabed.',
      'It made a low run along the edge of the flat, with little room to change its direction.',
    ], random);
  }
  if (tags.has('offshore') || tags.has('bluewater') || tags.has('pelagic')) {
    return choose([
      'It tore away into open water on a long, sustained run.',
      'It used the open water to build speed, pulling steadily against the drag.',
      'It surged away from the boat in a blistering run, keeping constant pressure on the outfit.',
    ], random);
  }
  if (tags.has('bottom_fishing') || tags.has('bottom')) {
    return choose([
      'It powered down towards the rough bottom and reef rubble.',
      'It stayed deep and drove for the seabed, keeping the line under heavy pressure.',
      'It hugged the bottom and pulled hard through the rough ground.',
    ], random);
  }
  return choose([
    'It changed direction suddenly and put a sharp load through the whole outfit.',
    'It made one final surge close to the bottom before the line went slack.',
    'It shook its head and powered away just as you tried to turn it.',
  ], random);
}

function getAbrasionSurface(species) {
  const tags = new Set(species?.tags || []);
  if (['mulloway', 'mangrove_jack', 'black_jewfish'].includes(species?.id)) return 'a pylon, jetty piling or submerged timber';
  if (tags.has('reef') || tags.has('rocky_reef')) return 'coral heads and sharp reef rock';
  if (tags.has('structure')) return 'a pylon, jetty piling or submerged hard edge';
  if (tags.has('rocky_edges') || tags.has('headlands')) return 'a jagged rock ledge near the headland';
  if (tags.has('sand_flats') || tags.has('beach') || tags.has('drop_offs')) return 'shell grit and rough ground along the channel drop-off';
  if (tags.has('bottom_fishing') || tags.has('bottom')) return 'rough reef rubble and the seabed';
  return 'rough underwater structure and the surrounding bottom';
}

function getFightBehaviour(species, random) {
  const id = species?.id;
  const tags = new Set(species?.tags || []);
  if (tags.has('toothy')) {
    return choose([
      'It shook its head violently and thrashed, bringing its teeth across the terminal tackle.',
      'It twisted and rolled under pressure, giving its teeth repeated chances to find the leader.',
      'It turned across the line in short, savage bursts, its teeth putting the leader at risk.',
    ], random);
  }
  if (SHARKS.has(id)) {
    return choose([
      'It rolled and thrashed under pressure, twisting the line around its body as it tried to get free.',
      'It drove low and rolled repeatedly, keeping the line tight against its rough skin.',
      'It shook its head and twisted through the water, putting repeated abrasion and shock through the terminal tackle.',
    ], random);
  }
  if (OPEN_WATER_IDS.has(id)) {
    return choose([
      'It accelerated hard and kept taking line with a sustained, powerful run.',
      'It sounded deep, then surged away again before you could regain control.',
      'It made a long run, using speed and open water to keep the pressure on your tackle.',
    ], random);
  }
  if (STRUCTURE_RUNNERS.has(id) || tags.has('structure')) {
    return choose([
      'It hit the brakes, turned sharply and powered straight for cover.',
      'It made a sudden powerful turn and tried to get its body around the nearest structure.',
      'It used a short, brutal first run to get down and away from you.',
    ], random);
  }
  if (tags.has('reef') || tags.has('rocky_reef')) {
    return choose([
      'It made a hard dive for the reef as soon as it felt the hook.',
      'It kept low and surged back towards the rough reef instead of running into open water.',
      'It fought close to the bottom, using the reef to protect itself.',
    ], random);
  }
  return choose([
    'It shook its head and made several quick lunges before the pressure suddenly disappeared.',
    'It surged low, then kicked away in a last burst of power.',
    'It changed direction sharply and loaded the rod before you could recover line.',
  ], random);
}

function getFailureTitle(failurePart) {
  const titles = {
    leader: '💥 LEADER PARTED!',
    mainline: '💥 MAINLINE SNAPPED!',
    rod: '⚠️ ROD OVERLOADED!',
    reel_drag: '⚠️ REEL DRAG MAXED OUT!',
    handline: '💥 HANDLINE OVERLOADED!',
    knot: '🪢 KNOT / CONNECTION FAILED!',
  };
  return titles[failurePart] || '💥 YOU WERE BROKEN OFF!';
}

function getComponentFailure(result) {
  const fight = result.fight || {};
  const species = result.species || {};
  const failurePart = fight.failurePart || (fight.leaderFailed ? 'leader' : fight.breakCause === 'abrasion' ? 'mainline' : 'mainline');
  const name = fight.failureItemName || ({
    leader: fight.leaderName || 'Your leader',
    mainline: fight.lineName || 'Your mainline',
    rod: fight.rodName || 'Your rod',
    reel_drag: fight.reelName || 'Your reel',
    handline: fight.rodName || 'Your handline',
    knot: 'The line connection',
  }[failurePart] || 'Your tackle');
  const rating = Number(fight.failureRatedKg);
  const ratingText = Number.isFinite(rating) && rating > 0 ? ` (${rating.toFixed(1)} kg rating)` : '';
  const tags = new Set(species.tags || []);

  if (failurePart === 'leader') {
    if (tags.has('toothy')) {
      return {
        label: `Leader failed · ${name}`,
        text: `On inspection, you find the **${name}** badly nicked and sliced through. The **${species.name}**'s teeth have cut the leader before the mainline could give way${ratingText}.`,
      };
    }
    if (fight.breakCause === 'abrasion') {
      const surface = getAbrasionSurface(species);
      return {
        label: `Leader abraded · ${name}`,
        text: `You wind in the loose end and inspect the **${name}**. It is roughened, flattened and frayed where it rubbed across **${surface}**${ratingText}. The leader has parted, while the mainline above it remains intact.`,
      };
    }
    return {
      label: `Leader overloaded · ${name}`,
      text: `On inspection, the **${name}** has parted at the terminal end under the fish's sustained pressure${ratingText}. Your mainline is still intact; the leader was the weakest link in the outfit.`,
    };
  }

  if (failurePart === 'rod') {
    return {
      label: `Rod overloaded · ${name}`,
      text: `The **${name}** was loaded beyond its safe line class${ratingText}. The blank couldn't absorb the fish's surge; the rod overloaded and the sudden pressure spike parted the line.`,
    };
  }

  if (failurePart === 'reel_drag') {
    const openWater = OPEN_WATER_IDS.has(species.id) || tags.has('bluewater') || tags.has('pelagic');
    const outcome = openWater
      ? 'The fish kept gaining line in open water; the sustained pressure eventually parted the mainline before you could turn it.'
      : "It couldn't slow the run before the fish reached cover, and the sudden pressure against the structure parted the mainline.";
    return {
      label: `Reel drag maxed · ${name}`,
      text: `The drag on **${name}** was pushed to its limit${ratingText}. ${outcome}`,
    };
  }

  if (failurePart === 'handline') {
    return {
      label: `Handline overloaded · ${name}`,
      text: `Your **${name}** was pulled beyond its controlled working load${ratingText}. The fish's surge drove the line past what the handline could safely manage, and you were broken off.`,
    };
  }

  if (failurePart === 'knot') {
    return {
      label: 'Knot / connection failure',
      text: `After the line goes slack, you inspect the connection and find the knot or join has slipped or parted. The tackle didn't fail along its length; the connection gave way under the sudden shock load.`,
    };
  }

  if (fight.breakCause === 'abrasion') {
    if (['mulloway', 'mangrove_jack', 'black_jewfish'].includes(species.id)) {
      return {
        label: `Mainline abrasion · ${name}`,
        text: `On inspection, the **${name}** is crushed, scuffed and frayed. The **${species.name}** wrapped you around a pylon or submerged piling, and the hard edge saw through the mainline.`,
      };
    }
    if (tags.has('reef') || tags.has('rocky_reef')) {
      return {
        label: `Mainline abrasion · ${name}`,
        text: `You inspect the **${name}** and find a rough, flattened section where it has been dragged across coral and sharp reef rock. The **${species.name}** made it back over the reef and scoured through the mainline.`,
      };
    }
    if (tags.has('structure') || STRUCTURE_RUNNERS.has(species.id)) {
      return {
        label: `Mainline abrasion · ${name}`,
        text: `On inspection, the **${name}** is badly scuffed and frayed. The **${species.name}** wrapped you around a pylon or submerged piling, and the hard edge saw through the mainline.`,
      };
    }
    if (tags.has('rocky_edges') || tags.has('headlands')) {
      return {
        label: `Mainline abrasion · ${name}`,
        text: `You find the **${name}** roughened and flattened where it scraped across a submerged rock ledge near the headland. The abrasion weakened it until it parted.`,
      };
    }
    if (tags.has('sand_flats') || tags.has('beach') || tags.has('drop_offs')) {
      return {
        label: `Mainline abrasion · ${name}`,
        text: `You inspect the **${name}** and find it scuffed through after rubbing across shell grit and rough ground along the drop-off.`,
      };
    }
    return {
      label: `Mainline abrasion · ${name}`,
      text: `On inspection, the **${name}** is visibly abraded and weakened. Repeated contact with the fish and surrounding bottom has worn through the line.`,
    };
  }

  return {
    label: `Mainline overloaded · ${name}`,
    text: `Upon inspecting the line, you find the **${name}** has snapped cleanly under the load${ratingText}. The **${species.name}** generated more pressure than the mainline could safely withstand.`,
  };
}

function buildBreakNarrative(result, random = Math.random) {
  const species = result.species || { name: 'The fish', tags: [] };
  const fight = result.fight || {};
  const failure = getComponentFailure(result);
  const behaviour = getFightBehaviour(species, random);
  const habitat = getHabitatContext(species, random);
  const load = Number(fight.fishLoadKg);
  const loadText = Number.isFinite(load) ? `Estimated fight load: **${load.toFixed(2)} kg**.` : '';
  return {
    title: getFailureTitle(fight.failurePart || (fight.leaderFailed ? 'leader' : 'mainline')),
    description: `You hooked a **${species.name}**, and it immediately put the outfit under pressure. ${behaviour}\n\n${habitat}\n\n${failure.text}${loadText ? `\n\n${loadText}` : ''}`,
    failureLabel: failure.label,
  };
}

module.exports = {
  buildBreakNarrative,
  getComponentFailure,
  getFailureTitle,
  getFightBehaviour,
  getHabitatContext,
  getAbrasionSurface,
};
