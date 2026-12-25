import { exportFps, isMaskActive, maskRectAt } from './tracking.mjs';

export function blurRadius(box) {
  return Math.min(60, Math.max(1, Math.round(Math.min(box.w, box.h) * (0.012 + box.strength / 280))));
}

function targets(box, index, hasBlur) {
  if (box.mode === 'blur') {
    const overlay = 'overlay@overlay' + index;
    return box.interval && !box.path ? [overlay] : ['crop@crop' + index, overlay];
  }
  return hasBlur ? ['drawbox@before' + index, 'drawbox@after' + index] : ['drawbox@after' + index];
}

function filterPosition(box, seconds) {
  const rect = maskRectAt(box, seconds);
  if (!isMaskActive(box, seconds)) rect.y = box.mode === 'blur' ? box.interval.frameHeight : 'ih';
  return rect;
}

export function filterTimeline(boxes, duration) {
  const hasBlur = boxes.some((box) => box.mode === 'blur');
  const moving = boxes.map((box, index) => ({ box, names: targets(box, index, hasBlur), previous: filterPosition(box, 0) }))
    .filter(({ box }) => box.path || box.interval);
  const commands = [];
  if (!moving.length) return '';
  for (let frame = 1; frame <= Math.ceil(duration * exportFps); frame++) {
    const time = frame / exportFps;
    const changes = [];
    for (const region of moving) {
      const position = filterPosition(region.box, time);
      for (const axis of ['x', 'y']) {
        if (position[axis] === region.previous[axis]) continue;
        for (const name of region.names) {
          if (axis === 'y' && name.startsWith('crop@') && !isMaskActive(region.box, time)) continue;
          changes.push(name + ' ' + axis + ' ' + position[axis]);
        }
      }
      region.previous = position;
    }
    if (changes.length) commands.push(Math.max(0, time - .0001).toFixed(6) + ' ' + changes.join(',') + ';');
  }
  return commands.join('\n');
}

export function videoFilter(boxes, animated = false) {
  const regions = boxes.map((box, index) => ({
    ...box, ...filterPosition(box, 0), crop: maskRectAt(box, 0), index
  }));
  const solids = regions.filter((box) => box.mode === 'solid');
  const blurs = regions.filter((box) => box.mode === 'blur');
  const filters = [];
  function drawSolid(box, placement) {
    return 'drawbox@' + placement + box.index + '=x=' + box.x + ':y=' + box.y +
      ':w=' + box.w + ':h=' + box.h + ':color=black:t=fill';
  }

  const preprocessing = ['fps=' + exportFps, 'setpts=PTS-STARTPTS', 'format=yuv444p'];
  if (animated) preprocessing.push('sendcmd=f=track.txt');
  if (blurs.length) preprocessing.push(...solids.map((box) => drawSolid(box, 'before')));
  filters.push('[0:v:0]' + preprocessing.join(',') + '[start]');
  let current = '[start]';
  for (const box of blurs) {
    const base = '[base' + box.index + ']';
    const source = '[source' + box.index + ']';
    const blur = '[blur' + box.index + ']';
    const next = '[effect' + box.index + ']';
    const radius = Math.min(Math.floor(Math.min(box.w, box.h) / 2), blurRadius(box));
    filters.push(current + 'split' + base + source);
    filters.push(source + 'crop@crop' + box.index + '=' + [box.w, box.h, box.crop.x, box.crop.y].join(':') +
      ',boxblur=luma_radius=' + radius + ':luma_power=2:chroma_radius=' + radius + ':chroma_power=2' + blur);
    filters.push(base + blur + 'overlay@overlay' + box.index + '=' + box.x + ':' + box.y + ':format=yuv444' + next);
    current = next;
  }
  const final = solids.map((box) => drawSolid(box, 'after'));
  final.push('format=yuv420p');
  filters.push(current + final.join(',') + '[masked]');
  return filters.join(';');
}
