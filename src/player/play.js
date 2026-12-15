import { createBalance } from './run.js';
import { createJourney, stamps } from './journey.js';
import { preferences } from './preferences.js';
import { createBasecamp } from '../ui/basecamp.js';
import { objective } from '../ui/objective.js';
import * as T from 'three';
import { portals } from '../villa/house.js';
import { clamp, smooth } from '../world/land.js';
import { createCar } from './car.js';
import { walk, cadence, ride, action } from './moves.js';
import { createPerson } from './person.js';
import { createSound } from '../audio/sound.js';
import { createFlight } from '../flight/fpv.js';
import { sight } from './sight.js';
import { createCollision, walkStep, WALK_RADIUS } from './collision.js';
import { createContacts } from './contacts.js';
import { createDriving } from './driving.js';
import { createChaseCamera } from './chase-camera.js';
import {
  busy,
  canToggleDoor,
  createTargeting,
  stepDoors,
  planApproach,
  seatView
} from './interaction.js';
import { createPlayerHud, stops } from './hud.js';

const { cos, sin, atan2, sqrt, hypot, PI, min, max, abs, exp } = Math,
  V = (...args) => new T.Vector3(...args),
  $ = (id) => document.getElementById(id);
const rotate = (start, end, f) => start + f * atan2(sin(end - start), cos(end - start));
export function play({
  scene,
  camera,
  canvas,
  sample,
  forest,
  barriers,
  solidAt,
  repaint,
  reframe,
  redrawShadow,
  photo,
  quality = () => {},
  manualTick = false
}) {
  const actor = createPerson(),
    vehicle = createCar(),
    audio = createSound(),
    doors = portals(scene),
    human = actor.root,
    car = vehicle.root;
  scene.add(human, car);
  const eyes = sight(camera, actor, car);
  const collision = createCollision({ sample, forest, doors, barriers, solidAt });
  const { ground, obstacle, nearTrees, blockedAt } = collision;
  const contacts = createContacts(scene, actor, ground);
  const driving = createDriving(vehicle, contacts.tires, sample, collision);
  const { park, carSpot, onCar, reset: resetCar } = driving;
  const walkable = (x, z) => !onCar(x, z, WALK_RADIUS) && !obstacle(x, z, WALK_RADIUS);
  const balance = createBalance();
  const chase = createChaseCamera(camera, car, sample, collision);
  const targetAction = createTargeting(doors, blockedAt, onCar);
  const hud = createPlayerHud(go);
  const { plan, call, notice, toast } = hud;
  human.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  car.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const player = V(),
    off = V(),
    previous = V(),
    ahead = V(),
    eyesState = { player, human };
  const drag = new Map(),
    down = new Set();
  const val = (a, b) => +down.has(a) - +down.has(b);
  const travel = V(),
    drift = V(),
    proposed = V();
  let nextShadow = 0,
    turnStep = 0,
    phase = 0,
    swivel = 0,
    approachPath = null,
    seatLocal = null,
    parkLevel = 0,
    seatYaw = 0,
    horizon = 1.19;
  let enabled = false,
    mode = 'walk',
    pace = 0,
    runOffset = 0,
    heading = PI,
    yaw = PI,
    tilt = 0.196,
    distance = 3.085,
    last = 0,
    clock = 0,
    aim = 0,
    restSeat = null,
    amount = 0,
    turnDelay = 0;
  let oldView = 0,
    stageYaw = 0;
  const pad = { x: 0, z: 0, run: false },
    stick = $('stick'),
    nub = $('nub');
  let first = false,
    face = 0;
  function changeView(save = true) {
    if (!enabled || !plan.hidden) return;
    first = !first;
    if (save) prefs.save({ ...prefs.value, first });
    eyes.clear();
    actor.firstPerson(first);
    $('pov').querySelector('span').innerText = first ? '第三人称' : '第一人称';
    chase.reset();
    if (mode === 'walk' && first) heading = yaw;
    turnDelay = 0;
    nextShadow = 0;
    updateUI();
    canvas.focus();
  }

  let flashTimer = 0,
    completed = false;
  function flash(label) {
    const note = $('journey-flash');
    note.textContent = label;
    note.hidden = false;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      note.hidden = true;
    }, 3100);
  }
  const prefs = preferences();
  const entrance = doors.find((d) => d.name === '入户门');
  const journey = createJourney({
    onChange({ stamp, completed: finished }) {
      if (finished) {
        completed = true;
        flash(
          matchMedia('(pointer: coarse)').matches
            ? '旅程完成 · 暂停后可退出飞行查看手记'
            : '旅程完成 · 按 Esc 退出飞行查看手记'
        );
      } else if (stamp && !flight.active) flash('获得印章　·　' + stamps.find((s) => s[0] === stamp)[1]);
    }
  });
  function stopGuide() {
    journey.stop();
    $('objective').hidden = true;
    toast('已收起引导，可在菜单中继续');
    canvas.focus();
  }
  const showGoal = objective(journey, toggleMap, fly, stopGuide);
  const base = createBasecamp({
    journey,
    prefs,
    launch,
    stopGuide,
    apply: savePreferences,
    previewSound() {
      audio.unlock();
      audio.race('count');
    }
  });
  function applyPreferences(before) {
    const next = prefs.value;
    if (next.volume !== before?.volume) audio.volume(next.volume);
    if (next.quality !== before?.quality) quality(next.quality);
    document.body.classList.toggle('no-tips', !next.tips);
    if (next.first !== first) changeView(false);
  }
  function savePreferences(next) {
    const old = prefs.value;
    const saved = prefs.save(next);
    applyPreferences(old);
    return saved;
  }
  function menu(tab = '', completion = false) {
    if (base.open || flight.active || !plan.hidden) return;
    clear();
    audio.engine(0, false);
    document.body.classList.remove('quiet');
    base.show({ tab, completion, driving: mode === 'drive' });
  }
  function launch(action) {
    clear();
    last = 0;
    audio.unlock();
    canvas.focus();
    if (action === 'tour') {
      if (journey.active) return;
      const place = journey.start();
      if (place === 'flight') {
        go('fire');
        fly();
      } else {
        go(place);
        // Recreate the prerequisite for the saved step through the ordinary
        // animation. No position or vehicle state needs to be serialized.
        const target = targetAction(mode, player, restSeat);
        if (
          (journey.step === 1 && target?.seat?.[0] === '炉边沙发') ||
          (journey.step === 3 && target?.door === entrance && !entrance.open) ||
          ([5, 6].includes(journey.step) && target?.type === 'car')
        )
          interact();
      }
      return;
    }
    if (action === 'resume') {
      if (mode === 'drive') audio.engine(driving.speed, true);
      return;
    }
    if (action === 'reset') {
      reset();
      return;
    }
    if (action === 'photo') {
      openPhoto();
      return;
    }
    if (action === 'flight') {
      fly();
      flight.select(0);
      return;
    }
    go(action === 'explore' ? 'fire' : action);
  }
  function welcome() {
    applyPreferences();
    if (!/^#(?:explore|fpv(?:-[1-6])?|setup|radio|bindings)$/.test(location.hash))
      base.show({ playing: false });
  }
  const flight = createFlight({
    onProgress: (event) => journey.event(event),
    scene,
    canvas,
    camera,
    audio,
    sample,
    nearTrees,
    solidAt,
    car,
    leave: () => {
      clear();
      last = 0;
      nextShadow = 0;
      chase.reset();
      if (mode === 'drive') audio.engine(driving.speed, true);
      if (completed) {
        completed = false;
        $('journey-flash').hidden = true;
        menu('journal', true);
      }
    }
  });
  function fly() {
    if (!enabled || !plan.hidden || flight.active) return;
    clear();
    audio.unlock();
    vehicle.cockpit(false, driving.steering, driving.speed);
    document.body.classList.remove('quiet');
    contacts.hide();
    $('journey-flash').hidden = true;
    flight.enter();
    if (journey.active && journey.step === 7) flight.select(0);
    redrawShadow();
  }

  function stepDrive(dt, fw, turn) {
    const { x, z } = park;
    if (driving.step(dt, fw, turn, down.has(' ') || down.has('brake'))) toast('前方受阻，倒车转向');
    if (driving.speed > 0) journey.drive(hypot(park.x - x, park.z - z));
    audio.engine(driving.speed, true);
    if (turnDelay <= 0) yaw = rotate(yaw, driving.yaw, 1 - exp(-5.16 * dt));
  }
  function stopDrive() {
    if (abs(driving.speed) > 0.56) {
      toast('按住空格刹车，停稳后下车');
      return;
    }
    const spot = carSpot();
    if (!spot) {
      toast(
        matchMedia('(pointer:coarse)').matches
          ? '驾驶侧空间不足，请挪车或在菜单中复位'
          : '驾驶侧空间不足，请挪车或按 R 返回车道'
      );
      return;
    }
    player.set(spot.stand[0], ground(...spot.stand), spot.stand[1]);
    parkLevel = spot.parkLevel;
    chase.blend(distance);
    yaw = driving.yaw - 1.182;
    tilt = 0.206;
    stageYaw = spot.yaw;
    amount = 1;
    mode = 'alight';
    turnDelay = 0;
    heading = stageYaw;
    driving.stop();
    audio.engine(0, false);
  }
  function approach(seat) {
    const path = planApproach(seat, player, walkable, carSpot);
    if (!path) {
      toast(seat ? '请从座位前或侧面靠近' : '请为驾驶侧留出开门空间');
      return;
    }
    if (!seat) parkLevel = path.mark.parkLevel;
    oldView = yaw;
    stageYaw = path.mark.yaw;
    balance.reset();
    approachPath = path;
    mode = 'approach';
    turnDelay = amount = 0;
    drift.set(0, 0, 0);
    pace = 0;
    clear();
  }
  function beginAction() {
    const { mark, seat } = approachPath;
    approachPath = null;
    pace = 0;
    heading = stageYaw;
    phase = 0;
    amount = 0;
    turnDelay = 0;
    player.set(mark.stand[0], ground(...mark.stand), mark.stand[1]);
    if (!seat) {
      mode = 'boarding';
      chase.blend();
      return;
    }
    mode = 'settle';
    restSeat = seat;
    audio.rest(true);
    const [, x, z, , a] = seat;
    seatYaw = a;
    seatLocal = [
      (player.x - x) * cos(a) - (player.z - z) * sin(a),
      (player.z - z) * cos(a) + (player.x - x) * sin(a)
    ];
    aim = seatView(seat);
  }
  function moveToMark(dt) {
    const q = approachPath,
      rem = q.total - q.run;
    let wanted = stageYaw;
    if (rem > 0.002) {
      q.sampleAt(q.run + 0.213, ahead);
      wanted = atan2(ahead.x - player.x, ahead.z - player.z);
      const turn = abs(atan2(sin(wanted - heading), cos(wanted - heading)));
      const goal = min(1.546, sqrt(6.32 * rem)) * (1 - 0.91 * smooth(0.54, 2.071, turn));
      q.speed += clamp(goal - q.speed, -4.18 * dt, 3.835 * dt);
      q.run += min(rem, q.speed * dt);
      q.sampleAt(q.run, player);
      wanted = rotate(wanted, stageYaw, 0.411 * (1 - smooth(0, 0.274, rem)));
    } else {
      q.speed = 0;
      q.pivot += dt;
    }
    pace += (q.speed - pace) * (1 - exp(-13 * dt));
    const d = atan2(sin(wanted - heading), cos(wanted - heading));
    const angle = clamp(d, -dt * 4.814, dt * 4.814);
    heading += angle;
    turnStep += angle;
    swivel += ((angle / dt) * 0.156 - swivel) * (1 - exp(-7.45 * dt));
    if (turnDelay <= 0) {
      const toward = q.seat
        ? q.seat[0] === '床'
          ? -2.04
          : q.seat[0] === '炉边沙发'
            ? -1.01
            : oldView
        : driving.yaw - 1.207;
      yaw += clamp(
        rotate(yaw, toward, 1 - exp(-dt * (rem < 1.25 ? 3.35 : 1.34))) - yaw,
        -1.24 * dt,
        1.24 * dt
      );
    }
    if (q.pivot > 0.162 && abs(d) < 0.076) beginAction();
  }
  function interact() {
    if (!enabled || !plan.hidden || busy(mode)) return;
    const it = targetAction(mode, player, restSeat);
    audio.unlock();
    if (!it) {
      toast('靠近门、座椅、床或越野车后互动');
      return;
    }
    if (it.type === 'door') {
      const d = it.door;
      if (!canToggleDoor(d, player, park)) {
        toast('退后一点再关门');
        return;
      }
      d.open = !d.open;
      if (d === entrance && d.open) journey.event('door');
      audio.door(d.open);
      toast(d.name + (d.open ? '已打开' : '已关闭'));
    } else if (it.type === 'seat') approach(it.seat);
    else if (it.type === 'rise') {
      mode = 'rise';
      turnDelay = 0;
      audio.rest(false);
    } else if (it.type === 'car') approach(null);
    else stopDrive();
  }
  function updateUI() {
    const choice = targetAction(mode, player, restSeat);
    if (journey.active && journey.step === 2 && choice?.door === entrance && entrance.open)
      journey.event('door');
    showGoal(mode, choice, restSeat, driving, entrance, player);
    hud.update(clock, mode, player, driving, first ? face : yaw, choice, restSeat);
  }
  function go(id) {
    const a = stops[id] || stops.fire;
    clear();
    eyes.clear();
    vehicle.setDoor(0);
    nextShadow = 0;
    approachPath = null;
    phase = 0;
    balance.reset();
    drift.set(0, 0, 0);
    swivel = 0;
    horizon = 1.185;
    runOffset = 0;
    chase.reset(2.1);
    if (id === 'car') {
      const x = park.x + 2.07 * cos(driving.yaw),
        z = park.z - 2.07 * sin(driving.yaw);
      if (onCar(x, z, 0.215) || obstacle(x, z, 0.215) || !carSpot()) resetCar();
      player.set(park.x + 2.07 * cos(driving.yaw), 0, park.z - 2.07 * sin(driving.yaw));
      yaw = driving.yaw - 1.22;
    } else {
      player.set(a[0], 0, a[1]);
      yaw = a[2];
    }
    player.y = ground(player.x, player.z);
    heading = yaw;
    tilt = 0.185;
    distance = 3.085;
    mode = 'walk';
    driving.stop();
    audio.rest(false);
    audio.engine(0, false);
    restSeat = null;
    amount = 0;
    pace = 0;
    turnDelay = 0;
    human.position.copy(player);
    human.rotation.y = yaw;
    enabled = true;
    closeMap();
    notice.hidden = true;
    document.body.classList.add('play');
    document.body.classList.remove('quiet');
    reframe();
    last = 0;
    updateUI();
    canvas.focus();
  }
  function clear() {
    down.clear();
    pad.x = pad.z = 0;
    pad.run = false;
    stick.classList.remove('sprinting');
    nub.style.transform = '';
    drag.clear();
  }
  function toggleMap() {
    clear();
    if (!plan.hidden) {
      plan.hidden = true;
      closeMap();
      return;
    }
    plan.dataset.goal = journey.goal || '';
    plan.hidden = false;
    $('playUI').inert = true;
    audio.engine(0, false);
    document.body.classList.remove('quiet');
    updateUI();
    (
      plan.querySelector('.pl-stop.is-goal') ??
      plan.querySelector('.pl-stop[aria-current="location"]') ??
      plan.querySelector('.pl-stop')
    )?.focus();
  }
  function closeMap() {
    plan.hidden = true;
    $('playUI').inert = false;
    last = 0;
    if (mode === 'drive') audio.engine(driving.speed, true);
    canvas.focus();
  }
  plan.addEventListener('planclose', closeMap);
  function suspend() {
    clear();
    enabled = false;
    redrawShadow();
    contacts.hide();
    plan.hidden = true;
    audio.engine(0, false);
    document.body.classList.remove('play');
  }
  function reset() {
    if (mode === 'drive') {
      resetCar();
      yaw = driving.yaw;
      toast('车辆已回到车道');
    } else go('fire');
  }

  function frameCamera(dt, F) {
    runOffset +=
      ((mode === 'walk' ? 0.36 * smooth(1.75, 3.9, pace) : 0) - runOffset) * (1 - exp(-5.2 * dt));
    const drive = mode === 'drive',
      loading = mode === 'boarding' || mode === 'alight';
    vehicle.cockpit?.(first && (drive || (loading && amount > 0.51)), driving.steering, driving.speed);
    if (first) {
      human.visible = true;
      eyesState.mode = mode;
      eyesState.yaw = yaw;
      eyesState.heading = heading;
      eyesState.seatYaw = seatYaw;
      eyesState.carYaw = driving.yaw;
      eyesState.amount = amount;
      eyesState.pace = pace;
      eyesState.phase = phase;
      eyesState.sleeping = restSeat?.[0] === '床';
      eyesState.F = F;
      face = eyes.render(dt, eyesState);
    } else {
      human.visible = chase.render(
        dt,
        mode,
        human.position,
        restSeat,
        yaw,
        tilt,
        distance + runOffset,
        horizon
      );
    }
  }
  let ch = 0,
    sh = 0;
  const yAt = (x, z) =>
    clamp(ground(player.x + ch * x + sh * z, player.z + ch * z - sh * x) - player.y, -0.21, 0.222);
  function advance(now) {
    if (!enabled || base.open) return;
    let dt = last ? clamp((now - last) * 0.001, 0.0001, 0.083) : 0.016;
    last = now;
    if (!plan.hidden) return;
    if (document.hidden) return;
    if (flight.active) {
      flight.frame(dt);
      repaint();
      return;
    }
    clock += dt;
    turnDelay -= dt;
    hud.tick(dt);
    if (stepDoors(doors, dt)) redrawShadow();
    const fw = clamp(val('w', 's') + val('arrowup', 'arrowdown') + pad.z, -1, 1);
    const turn = val('arrowleft', 'arrowright'),
      side = clamp(val('a', 'd') + pad.x, -1, 1);
    if (mode === 'walk') walkInput(dt, fw, turn, side);
    else if (mode === 'approach') moveToMark(dt);
    // A completed approach can enter boarding or settling during this tick.
    let F;
    if (mode === 'walk' || mode === 'approach') F = walkingPose(dt);
    else if (mode === 'drive' || mode === 'boarding' || mode === 'alight')
      F = vehiclePose(dt, fw, turn, side);
    else F = restingPose(dt, turn);
    actor.pose(F);
    frameCamera(dt, F);
    contacts.update(F, player, mode, heading, restSeat, seatYaw, amount);
    if (clock >= nextShadow) {
      redrawShadow();
      nextShadow =
        clock +
        ((mode === 'walk' && pace < 0.03) ||
        mode === 'rest' ||
        (mode === 'drive' && abs(driving.speed) < 0.01)
          ? 0.273
          : 0.044);
    }
    updateUI();
    repaint();
  }
  function walkInput(dt, fw, turn, side) {
    yaw += turn * dt * 1.895;
    const k = hypot(fw, side),
      rate = (down.has('shift') || pad.run ? 3.989 : 1.556) / max(1, k);
    proposed.set((sin(yaw) * fw + cos(yaw) * side) * rate, 0, (cos(yaw) * fw - sin(yaw) * side) * rate);
    drift.lerp(proposed, 1 - exp(-(k > 0.01 ? 7.8 : 12.5) * dt));
    if (drift.length() < 0.024) drift.set(0, 0, 0);
    const n = max(1, Math.ceil((dt * drift.length()) / 0.059));
    previous.copy(player);
    for (let i = 0; i < n; i++)
      walkStep(player, (drift.x * dt) / n, (drift.z * dt) / n, ground, walkable);
    travel.subVectors(player, previous);
    if (
      journey.active &&
      journey.step === 3 &&
      entrance.t > 0.94 &&
      previous.z >= entrance.z - 0.28 &&
      player.z < entrance.z - 0.28 &&
      abs(player.x - entrance.x) < 0.85
    )
      journey.event('inside');
    const speed = travel.length() / dt;
    if (speed > 0.022 || first) {
      const wanted = first ? yaw : atan2(travel.x, travel.z),
        old = heading;
      heading = rotate(heading, wanted, first ? 1 : 1 - exp(-11.02 * dt));
      turnStep += heading - old;
      swivel += (clamp(((heading - old) / dt) * 0.121, -1, 1) - swivel) * (1 - exp(-8.7 * dt));
    } else swivel *= exp(-9 * dt);
    pace += (speed - pace) * (1 - exp(-18 * dt));
  }
  function walkingPose(dt) {
    player.y += (ground(player.x, player.z) - player.y) * (1 - exp(-19 * dt));
    const before = phase,
      rate = cadence(pace);
    phase = (phase + dt * rate * smooth(0.016, 0.46, pace)) % 1;
    if (((before > 0.5 && phase < 0.5) || (before < 0.5 && phase >= 0.5)) && pace > 0.4)
      audio.step(player.z < -3 || player.x < -27 || player.z > 10.619 || player.x > 2.36, pace > 2.5);
    ch = cos(heading);
    sh = sin(heading);
    const F = walk(clock, pace, phase, swivel, yAt);
    if (mode === 'walk') balance.pose(F, dt, phase, pace, player, heading, swivel, yAt, travel, first);
    // Pivot in short alternating steps. The planted boot counter-rotates
    // around its contact while the free boot turns ahead of the pelvis.
    const pivot = clamp(abs(swivel) * 1.79) * (1 - smooth(0.28, 1.075, pace));
    if (pivot > 0.002) {
      const w = (turnStep * PI) / 1.084;
      for (let j = 0; j < 2; j++) {
        const k = j === 0 ? 1 : -1,
          f = F.feet[j],
          lift = max(0, k * sin(w));
        const a = -0.317 * cos(w) * k * pivot;
        f[1] += 0.062 * pivot * lift;
        f[4] += a;
        f[2] -= k * 0.142 * a;
        f[3] += 0.136 * lift * pivot;
      }
      F.hip[0] -= pivot * 0.034 * sin(w);
      F.hip[1] -= 0.021 * pivot;
      F.pelvis[1] += 0.134 * swivel * pivot;
      F.chest[1] += 0.326 * swivel * pivot;
      F.head[1] += 0.748 * swivel * pivot;
    }
    human.quaternion.setFromAxisAngle(up, heading);
    human.position.copy(player);
    horizon += (1.214 - 0.15 * runOffset - horizon) * (1 - exp(-7 * dt));
    return F;
  }
  function vehiclePose(dt, fw, turn, side) {
    const drive = mode === 'drive',
      exit = mode === 'alight',
      old = amount;
    if (drive) stepDrive(dt, fw, clamp(side + turn, -1, 1));
    else {
      amount = clamp(amount + ((exit ? -1 : 1) * dt) / (exit ? 3.82 : 4.276));
      if ((old < 0.129 && amount >= 0.129) || (old > 0.945 && amount <= 0.945)) audio.door(true);
      if ((old < 0.949 && amount >= 0.949) || (old > 0.13 && amount <= 0.13)) audio.door(false);
      if (turnDelay <= 0) {
        yaw = rotate(yaw, driving.yaw - 1.182, 1 - exp(-6.3 * dt));
        tilt += (0.206 - tilt) * (1 - exp(-5.76 * dt));
      }
    }
    const F = ride(amount, vehicle, driving.steering, clock, exit, parkLevel);
    vehicle.setDoor(F.door);
    human.quaternion.copy(car.quaternion);
    centerRig(F, park);
    horizon += (1.067 - horizon) * (1 - exp(-7 * dt));
    if (!drive && (amount === 1 || amount === 0)) {
      chase.blend(amount === 1 ? 6.74 : undefined);
      if (amount === 1) {
        mode = 'drive';
        journey.board();
        yaw = driving.yaw;
        tilt = 0.328;
        driving.stop();
        turnDelay = 0;
        audio.engine(0, true);
      } else {
        mode = 'walk';
        journey.event('exit');
        heading = stageYaw;
        yaw = first ? stageYaw : driving.yaw - 1.22;
        tilt = 0.195;
        swivel = 0;
        phase = 0;
        pace = 0;
        drift.set(0, 0, 0);
      }
    }
    return F;
  }
  function restingPose(dt, turn) {
    const rising = mode === 'rise',
      [name, x, z] = restSeat,
      sleeping = name === '床';
    amount = clamp(
      amount + ((rising ? -1 : 1) * dt) / (sleeping ? (rising ? 3.13 : 3.28) : rising ? 1.385 : 1.614)
    );
    if (amount >= 1 && mode !== 'rest') {
      mode = 'rest';
      journey.seated(name);
    }
    if (turnDelay <= 0 && mode !== 'rest') {
      yaw = rotate(yaw, aim, 1 - exp(-3.323 * dt));
      tilt += ((sleeping ? 0.357 : 0.194) - tilt) * (1 - exp(-3.01 * dt));
    }
    if (turn) {
      if (first) eyes.drag(-turn * dt * 318, 0, false);
      else yaw += turn * dt * 1.37;
    }
    const F = action(restSeat, amount, seatLocal, player.y, clock, rising);
    human.quaternion.setFromAxisAngle(up, seatYaw);
    centerRig(F, off.set(x, 0, z));
    // Keep camera height relative to this floor, even on the raised bedroom slab.
    human.position.y = player.y;
    F.hip[1] -= player.y;
    for (const pt of F.feet) pt[1] -= player.y;
    for (const pt of F.hands) pt[1] -= player.y;
    const targetH = F.hip[1] + (sleeping ? 0.353 : 0.269);
    horizon += (targetH - horizon) * (1 - exp(-7.75 * dt));
    if (rising && amount === 0) {
      if (name === '炉边沙发') journey.event('rise');
      restSeat = null;
      mode = 'walk';
      heading = stageYaw;
      if (first) yaw = stageYaw;
      phase = 0;
      swivel = 0;
      pace = 0;
      drift.set(0, 0, 0);
    }
    return F;
  }
  function centerRig(F, center) {
    const x = F.hip[0],
      z = F.hip[2];
    human.position.set(x, 0, z).applyQuaternion(human.quaternion).add(center);
    F.hip[0] = F.hip[2] = 0;
    for (const q of F.hands) {
      q[0] -= x;
      q[2] -= z;
    }
    for (const q of F.feet) {
      q[0] -= x;
      q[2] -= z;
    }
  }
  const up = V(0, 1, 0);
  function loop(now) {
    requestAnimationFrame(loop);
    if (enabled) advance(now);
  }
  function trigger(e) {
    if (!enabled || base.open || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    audio.unlock();
    if (!plan.hidden) {
      if (k === 'escape' || k === 'm') {
        e.preventDefault();
        if (!e.repeat) toggleMap();
      }
      return;
    }
    if (
      e.target.closest?.('button') &&
      (k === ' ' || k === 'enter') &&
      !(k === ' ' && mode === 'drive' && !flight.active)
    )
      return;
    if (flight.active) {
      flight.key(e, k);
      return;
    }
    if (
      [
        'w',
        'a',
        's',
        'd',
        'e',
        'f',
        'r',
        ' ',
        'shift',
        'arrowup',
        'arrowdown',
        'arrowleft',
        'arrowright',
        'v',
        'g',
        'm',
        'escape'
      ].includes(k)
    )
      e.preventDefault();
    if (!e.repeat) {
      if (k === 'g') fly();
      else if (k === 'v') changeView();
      else if (k === 'm') toggleMap();
      else if (k === 'f1') {
        e.preventDefault();
        menu('guide');
      } else if (k === 'escape') {
        if (document.body.classList.contains('quiet')) document.body.classList.remove('quiet');
        else menu();
      } else if (k === 'h') document.body.classList.toggle('quiet');
      else if (k === 'r' && plan.hidden) reset();
      else if ((k === 'e' || k === 'f') && plan.hidden) interact();
    }
    if (plan.hidden && !base.open && !flight.active) down.add(k);
  }
  addEventListener('keydown', trigger);
  addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    flight.up(k);
    down.delete(k);
  });
  addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => {
    clear();
    last = 0;
  });
  function rotateCam(dx, dy) {
    dx *= prefs.value.sensitivity / 100;
    dy *= (prefs.value.sensitivity / 100) * (prefs.value.invert ? -1 : 1);
    if (first) {
      if (mode === 'walk') yaw -= dx * 0.0047;
      eyes.drag(dx, dy, mode === 'walk');
      return;
    }
    yaw -= dx * 0.0051;
    tilt = clamp(tilt + dy * 0.0047, -0.19, 0.742);
    turnDelay = 2.5;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!enabled || !plan.hidden || base.open || flight.active) return;
    canvas.focus();
    canvas.setPointerCapture(e.pointerId);
    audio.unlock();
    drag.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = drag.get(e.pointerId);
    if (!enabled || !p) return;
    rotateCam(e.clientX - p.x, e.clientY - p.y);
    p.x = e.clientX;
    p.y = e.clientY;
  });
  for (const n of ['pointercancel', 'pointerup', 'lostpointercapture'])
    canvas.addEventListener(n, (e) => drag.delete(e.pointerId));
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (enabled && plan.hidden && !base.open) {
        e.preventDefault();
        if (flight.active) {
          flight.wheel(e.deltaY);
          return;
        }
        if (first) {
          eyes.zoom(e.deltaY);
          return;
        }
        distance = clamp(distance * Math.exp(e.deltaY * 0.0011), 1.091, 5.56);
      }
    },
    { passive: false }
  );
  function movePad(e) {
    const b = stick.getBoundingClientRect(),
      x = e.clientX - b.left - b.width / 2,
      z = e.clientY - b.top - b.height / 2,
      D = max(31, hypot(x, z));
    pad.run = hypot(x, z) >= (pad.run ? 39 : 46);
    stick.classList.toggle('sprinting', pad.run && mode === 'walk');
    pad.x = -x / D;
    pad.z = -z / D;
    nub.style.transform = 'translate(' + -pad.x * 31 + 'px,' + -pad.z * 31 + 'px)';
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId);
    audio.unlock();
    movePad(e);
  };
  stick.onpointermove = (e) => {
    if (stick.hasPointerCapture(e.pointerId)) movePad(e);
  };
  stick.onlostpointercapture = () => {
    pad.x = pad.z = 0;
    pad.run = false;
    stick.classList.remove('sprinting');
    nub.style.transform = '';
  };
  $('brake').onpointerdown = (e) => {
    e.target.setPointerCapture(e.pointerId);
    down.add(' ');
  };
  $('brake').onlostpointercapture = () => down.delete(' ');
  $('menu').onclick = () => menu();
  $('takeoff').onclick = fly;
  $('pov').onclick = () => changeView();
  $('layout').onclick = toggleMap;
  function openPhoto() {
    suspend();
    $('journey-flash').hidden = true;
    photo();
  }
  $('lens').onclick = openPhoto;
  $('resume').onclick = () => {
    document.body.classList.add('play');
    enabled = true;
    clear();
    last = 0;
    reframe();
    if (mode === 'drive') audio.engine(driving.speed, true);
    canvas.focus();
  };
  // Release of a held brake must not turn into an exit click at low speed.
  let braking = false;
  call.onpointerdown = (e) => {
    braking = mode === 'drive' && abs(driving.speed) > 0.56;
    if (!braking) return;
    call.setPointerCapture(e.pointerId);
    down.add('brake');
  };
  call.onlostpointercapture = () => down.delete('brake');
  call.onclick = (e) => {
    if (e.detail && braking) {
      braking = false;
      canvas.focus();
      return;
    }
    interact();
    canvas.focus();
  };
  if (!manualTick) {
    requestAnimationFrame(loop);
    const entry = globalThis.location?.hash;
    const courseEntry = /^#fpv-([1-6])$/.exec(entry);
    if (courseEntry || ['#fpv', '#radio', '#setup', '#bindings'].includes(entry))
      requestAnimationFrame(() => {
        fly();
        if (courseEntry) flight.select(Number(courseEntry[1]) - 1);
        else if (entry === '#radio') flight.setup();
        else if (entry === '#setup') flight.openSettings();
        else if (entry === '#bindings') flight.openBindings();
      });
  }
  return {
    get active() {
      return enabled;
    },
    get airborne() {
      return flight.active;
    },
    get video() {
      return flight.video;
    },
    go,
    suspend,
    doors,
    player,
    car,
    get status() {
      return mode;
    },
    get amount() {
      return amount;
    },
    get vel() {
      return driving.speed;
    },
    advance,
    welcome,
    savePhoto: () => journey.event('photo'),
    interact,
    resetCar
  };
}
