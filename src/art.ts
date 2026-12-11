/** 火花明信片使用的六种独立版画图形。 */
export type Motif = 'moth' | 'fish' | 'swallow' | 'mountain' | 'lighthouse' | 'flower';

type Plate = CanvasRenderingContext2D;
type Random = () => number;

/** 根据作品种子产生稳定的随机序列。 */
function makeRandom(seed: number): Random {
  let value = seed >>> 0;
  return function next(): number {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

/** 印下一块闭合的墨形。 */
function shape(ctx: Plate, color: string, outline: string): void {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(outline));
}

/** 以圆角笔触刻出一条细线。 */
function stroke(ctx: Plate, color: string, width: number, outline: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D(outline));
}

/** 在局部印一枚椭圆，可作为眼睛、太阳或种子。 */
function oval(ctx: Plate, color: string, x: number, y: number, rx: number, ry: number, angle = 0): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}

/** 在剪裁图形中施加错行半调网点，点径沿一个方向衰减。 */
function screen(ctx: Plate, color: string, outline: string, bounds: readonly [number, number, number, number], spacing: number, random: Random, fadeRight = true): void {
  const [xMin, yMin, xMax, yMax] = bounds;
  ctx.save();
  ctx.clip(new Path2D(outline));
  const dots = new Path2D();
  let row = 0;
  for (let y = yMin; y < yMax; y += spacing * .84, row++) {
    for (let x = xMin + (row % 2) * spacing * .5; x < xMax; x += spacing) {
      const unit = (x - xMin) / (xMax - xMin);
      const fade = fadeRight ? 1 - unit : unit;
      const radius = spacing * (.08 + .32 * fade) * (.88 + .24 * random());
      dots.moveTo(x + radius, y);
      dots.arc(x, y, radius, 0, 2 * Math.PI);
    }
  }
  ctx.fillStyle = color;
  ctx.fill(dots);
  ctx.restore();
}

/** 绘制天蛾的一侧前翅与后翅，两层套色共同塑造鳞粉。 */
function mothWing(ctx: Plate, ink: string, paper: string, accent: string, random: Random): void {
  shape(ctx, ink, 'M-13 12 Q-75 47 -136 132 Q-163 166 -210 176 Q-211 161 -232 161 Q-230 145 -255 146 Q-249 130 -272 124 Q-271 106 -293 100 Q-276 33 -169 -34 L-23 -47 Z');
  shape(ctx, accent, 'M-42 16 Q-107 46 -156 117 Q-186 159 -212 154 Q-192 132 -180 107 Q-140 34 -47 6 Z');
  shape(ctx, paper, 'M-75 27 Q-136 66 -168 123 Q-177 135 -196 142 Q-161 75 -112 43 Z');
  shape(ctx, ink, 'M-18 -37 C-68 -106 -187 -158 -399 -206 Q-406 -203 -391 -160 Q-379 -117 -359 -69 Q-332 -14 -298 22 Q-283 34 -282 47 Q-218 35 -180 56 Q-116 74 -25 24 Q-17 4 -18 -37 Z');
  const dotField='M-376 -163 Q-313 -115 -261 -107 Q-162 -89 -101 -28 L-39 11 Q-165 -11 -251 -41 Q-325 -59 -376 -132 Z';
  screen(ctx, paper, dotField, [-386,-170,-46,14],9,random);
  shape(ctx, paper,'M-357 -107 Q-297 -61 -248 -64 Q-233 -64 -219 -73 Q-224 -54 -244 -49 Q-295 -42 -350 -88 Z');
  shape(ctx, accent,'M-285 -43 Q-243 -24 -198 -28 Q-151 -31 -110 -10 Q-168 -16 -203 -3 Q-241 13 -273 -9 Z');
  shape(ctx, paper,'M-239 0 Q-214 -12 -186 -12 Q-191 -1 -215 4 Z');
  stroke(ctx,paper,2.4,'M-377 -185 Q-276 -153 -214 -123');
}

/** 展翅夜蛾与点着的火柴。火光的宽侧向纸面敞开。 */
function moth(ctx: Plate, ink: string, paper: string, accent: string, random: Random): void {
  ctx.save();
  ctx.translate(505,465);
  ctx.rotate((-.18 + random()*.13));
  ctx.save();
  ctx.rotate((random()-.5)*.12);
  mothWing(ctx,ink,paper,accent,random);
  ctx.restore();
  ctx.save();
  ctx.scale(-1,1);
  ctx.rotate(-.10 + random()*.06);
  mothWing(ctx,ink,paper,accent,random);
  ctx.restore();
  shape(ctx,ink,'M-26 -66 Q-48 -52 -37 -23 Q-44 -11 -30 9 Q-35 37 -25 82 Q-17 140 0 166 Q21 145 26 83 Q33 56 27 21 Q44 2 36 -23 Q40 -51 23 -65 Q8 -83 -11 -75 Z');
  shape(ctx,paper,'M-29 -36 Q-18 -53 0 -53 Q20 -50 28 -33 L22 -14 Q18 -34 10 -32 L3 -22 L-1 -35 L-13 -23 L-15 -33 L-27 -14 Z');
  for(let i=0;i<4;i++) {
    const y=26+i*25;
    const width=27-i*4;
    shape(ctx,i===1?paper:accent,`M${-width} ${y} Q0 ${y+16} ${width} ${y-1} L${width-3} ${y+11} Q0 ${y+24} ${-width+1} ${y+9} Z`);
  }
  for(const side of [-1,1]) {
    ctx.save(); ctx.scale(side,1);
    stroke(ctx,ink,5,'M10 -67 Q43 -118 93 -137');
    for(let i=0;i<12;i++) {
      const t=i/12;
      const x=22+65*t;
      const y=-85-58*t+10*t*t;
      stroke(ctx,ink,3.2,`M${x} ${y} q${-5+4*t} ${-15+9*t} ${-2+4*t} ${-21+15*t} M${x} ${y} q7 1 ${13-5*t} ${-1-4*t}`);
    }
    ctx.restore();
  }
  ctx.restore();
  shape(ctx,paper,'M784 691 Q748 657 769 609 Q781 586 773 556 Q806 583 808 621 Q816 593 842 572 Q819 626 839 647 Q854 677 823 704 Z');
  shape(ctx,ink,'M798 692 L817 681 L935 861 L924 872 Z');
  shape(ctx,paper,'M813 703 L818 701 L926 861 L923 864 Z');
  oval(ctx,ink,806,685,17,26,-.57);
  oval(ctx,accent,800,677,6,10,-.62);
}

/** 燕子的大翼、分叉尾羽和刮刻的羽纹。 */
function swallow(ctx: Plate, ink: string, paper: string, accent: string, random: Random): void {
  ctx.save();
  ctx.translate(500,500);
  ctx.rotate((random()-.5)*.20);
  ctx.translate(-500,-500);
  shape(ctx,accent,'M266 534 C223 461 202 402 206 340 Q279 391 385 429 L531 464 L481 554 Z');
  shape(ctx,ink,'M159 823 Q187 689 311 553 Q347 511 369 478 Q278 364 243 111 Q309 171 354 198 Q428 241 479 263 Q561 299 592 374 L616 425 Q685 382 737 385 Q770 382 801 414 L908 422 L821 451 Q792 498 720 527 Q647 566 589 595 Q493 628 375 626 L234 697 L323 611 Q234 659 159 823 Z');
  shape(ctx,paper,'M259 154 Q310 222 385 271 Q466 324 499 374 Q410 295 365 282 Q315 249 276 202 Z');
  shape(ctx,accent,'M324 259 Q384 324 432 348 Q474 367 505 402 Q432 359 384 348 Q355 318 324 259 Z');
  const feathers='M340 295 Q392 364 463 395 Q509 416 551 481 L507 475 Q433 448 400 405 Q366 358 340 295 Z';
  screen(ctx,paper,feathers,[340,290,558,487],9,random,false);
  shape(ctx,paper,'M803 449 Q773 471 749 469 Q697 462 667 488 Q638 522 553 567 Q495 596 419 605 Q529 626 616 574 Q684 541 735 516 Q788 486 803 449 Z');
  shape(ctx,accent,'M797 446 Q762 449 734 446 Q703 445 675 466 Q713 456 746 469 Q776 475 797 446 Z');
  oval(ctx,paper,764,416,8,7);
  oval(ctx,ink,766,416,3,3);
  shape(ctx,paper,'M322 597 Q255 652 208 721 Q253 637 309 598 Z');
  stroke(ctx,ink,5,'M151 739 Q109 781 76 803');
  stroke(ctx,ink,2.5,'M165 754 Q129 793 104 808');
  ctx.restore();
}

/** 飞鱼用宽大的扇形胸鳍与水面产生跃出的方向感。 */
function fish(ctx: Plate, ink: string, paper: string, accent: string, random: Random): void {
  ctx.save(); ctx.translate(500,480); ctx.rotate(-.19+(random()-.5)*.19); ctx.translate(-500,-480);
  shape(ctx,ink,'M441 506 Q457 421 417 262 Q414 241 434 251 Q542 303 608 415 Q625 442 627 483 Z');
  shape(ctx,paper,'M460 284 Q520 320 566 404 Q504 341 467 320 Z');
  shape(ctx,ink,'M149 494 Q106 446 65 437 Q75 492 131 558 Q94 583 53 655 Q136 645 218 568 Q389 632 560 613 Q735 598 843 534 Q881 515 904 483 Q872 443 797 427 Q648 391 508 422 Q346 452 215 532 Q184 515 149 494 Z');
  shape(ctx,paper,'M215 548 Q355 469 498 450 Q637 426 766 444 Q618 431 477 470 Q341 501 222 557 Z');
  const flank='M264 560 Q410 506 550 498 Q693 491 783 512 Q688 584 531 600 Q366 603 264 560 Z';
  screen(ctx,accent,flank,[255,493,795,605],11,random);
  shape(ctx,ink,'M628 491 Q571 474 515 434 Q410 346 280 214 Q257 192 230 200 Q213 214 235 286 Q263 387 350 454 Q435 525 535 547 Q600 557 635 516 Z');
  shape(ctx,accent,'M251 232 Q332 310 415 374 Q373 359 335 340 Q286 303 251 232 Z');
  for(let i=0;i<7;i++) {
    const t=i/7;
    const x=253+75*t; const y=267+115*t;
    shape(ctx,paper,`M${x} ${y} Q${375+19*t} ${404+55*t} ${557+14*t} ${512+7*t} Q${416+5*t} ${446+47*t} ${x+13} ${y+24} Z`);
  }
  shape(ctx,ink,'M562 581 Q510 621 462 682 Q524 683 619 593 Z');
  shape(ctx,paper,'M770 460 Q738 487 747 522 Q756 546 775 546 Q748 518 758 490 Z');
  oval(ctx,paper,822,464,18,16,-.12); oval(ctx,ink,826,463,9,9);
  stroke(ctx,paper,3.5,'M869 494 Q886 490 893 482');
  ctx.restore();
  for(let i=0;i<4;i++) {
    const x=93+i*125;const y=741+((i+1)%3)*32;
    shape(ctx,i%2===0?ink:accent,`M${x} ${y} q57 -7 92 -24 q-20 17 -60 27 q73 6 142 -2 q-74 19 -174 9 Z`);
  }
}

/** 画出两组山脊与一轮带网点的低太阳。 */
function mountain(ctx: Plate, ink: string, paper: string, accent: string, random: Random): void {
  const shift=(random()-.5)*85;
  oval(ctx,paper,693+shift,288,104,104);
  ctx.save(); ctx.translate(shift,0);
  screen(ctx,accent,'M588 288 A104 104 0 0 0 794 311 Q719 340 588 302 Z',[585,280,803,394],9,random,false);
  ctx.restore();
  shape(ctx,ink,'M55 716 L116 655 L179 570 L212 539 L279 403 L320 439 L375 384 L408 341 L456 377 L498 306 L535 256 L577 327 L600 340 L646 425 L677 397 L704 430 L746 389 L793 445 L849 491 L910 576 L965 617 L960 731 L826 775 L672 751 L507 777 L356 741 L182 776 L46 744 Z');
  shape(ctx,paper,'M178 606 L278 428 L303 457 L269 450 L249 513 L236 510 L222 549 Z');
  shape(ctx,paper,'M381 416 L408 364 L453 399 L495 332 L534 274 L515 357 L524 346 L512 390 L470 450 L482 400 L455 425 L458 408 L438 425 L410 390 Z');
  shape(ctx,paper,'M537 292 L566 340 L582 353 L611 405 L595 409 L571 382 L578 421 L558 401 Z');
  shape(ctx,paper,'M665 447 L677 418 L698 449 L678 437 L666 468 L645 488 Z');
  shape(ctx,paper,'M707 470 L748 407 L782 452 L749 434 L759 456 L743 451 L724 487 Z');
  shape(ctx,accent,'M66 705 L186 605 L275 554 L231 610 L286 585 L369 468 L327 568 L352 544 L380 542 L437 475 L405 538 L416 553 L341 627 L290 653 L207 678 L163 698 Z');
  shape(ctx,accent,'M522 453 L557 415 L536 481 L553 478 L497 534 L472 571 L453 569 L400 632 L415 593 L395 602 L473 516 Z');
  shape(ctx,accent,'M628 530 L694 480 L668 506 L684 501 L647 546 L591 576 L610 553 L573 568 Z');
  shape(ctx,paper,'M167 707 Q301 655 388 661 Q471 667 569 619 Q665 576 741 588 Q811 599 896 559 Q836 606 752 610 Q677 602 583 641 Q484 689 393 677 Q286 673 167 707 Z');
  screen(ctx,paper,'M137 735 Q321 683 447 707 Q566 729 697 655 Q810 610 906 630 L934 652 Q809 632 702 689 Q558 764 444 738 Q323 714 137 747 Z',[122,612,938,752],11,random);
}

/** 灯塔、扇形航标光束及海浪组成海岸图。 */
function lighthouse(ctx: Plate, ink: string, paper: string, accent: string, random: Random): void {
  ctx.save(); ctx.translate((random()-.5)*58,0);
  shape(ctx,paper,'M596 330 L103 170 L76 481 L596 349 Z');
  screen(ctx,accent,'M579 337 L108 192 L101 246 L568 341 Z',[92,185,580,348],9,random);
  shape(ctx,ink,'M490 738 L559 407 L663 407 L703 720 L743 754 L738 779 L466 774 Z');
  shape(ctx,paper,'M580 417 L624 417 L623 482 L570 507 Z');
  shape(ctx,paper,'M563 565 L631 529 L635 610 L549 651 Z');
  shape(ctx,paper,'M542 704 L643 664 L653 715 L533 743 Z');
  screen(ctx,accent,'M626 424 L651 422 L682 715 L657 728 Z',[620,415,693,739],9,random,false);
  shape(ctx,ink,'M531 393 L678 391 L674 411 L539 415 Z M551 317 L661 314 L657 384 L550 387 Z M535 311 Q557 299 574 274 L601 255 L612 229 L619 252 Q638 264 650 284 L674 307 L672 315 L535 319 Z');
  shape(ctx,paper,'M563 328 L589 326 L588 374 L560 375 Z M601 325 L624 325 L627 373 L601 373 Z');
  oval(ctx,paper,608,349,20,24);
  stroke(ctx,ink,5,'M530 391 L530 371 L676 368 L677 391 M549 372 L549 391 M654 370 L655 389');
  ctx.restore();
  shape(ctx,ink,'M54 777 L134 754 L205 766 L280 730 L339 738 L428 693 L481 705 L596 675 L657 695 L695 681 L759 707 L843 695 L960 762 L953 795 L796 786 L725 808 L601 786 L494 811 L363 785 L218 813 L102 800 Z');
  for(let i=0;i<4;i++) {
    const x=135+i*180, y=841+(i%2)*22;
    shape(ctx,i===2?accent:ink,`M${x} ${y} q62 4 99 -12 q-14 17 -31 20 l88 2 q-76 10 -161 -3 Z`);
  }
}

/** 用大片弧形花瓣、刻线和中心花粉构成罂粟花。 */
function flower(ctx: Plate, ink: string, paper: string, accent: string, random: Random): void {
  ctx.save();ctx.translate(500,440);ctx.rotate(-.1+(random()-.5)*.25);ctx.translate(-500,-440);
  stroke(ctx,ink,16,'M509 435 C507 618 650 668 546 887');
  shape(ctx,ink,'M583 706 Q632 633 761 635 L740 658 L711 661 L721 669 L682 680 L692 685 Q647 689 587 728 Z');
  shape(ctx,ink,'M576 757 Q517 702 397 696 L426 725 L456 728 L448 738 L483 750 L473 754 Q519 755 570 774 Z');
  stroke(ctx,paper,3,'M609 700 Q669 654 736 645 M551 750 Q497 718 430 710');
  stroke(ctx,ink,8,'M573 781 Q682 753 731 569');
  shape(ctx,ink,'M731 576 Q709 547 735 515 Q760 486 793 485 Q803 510 788 546 Q770 582 731 576 Z');
  shape(ctx,paper,'M741 565 Q764 554 783 507 Q789 545 756 565 Z');
  shape(ctx,accent,'M506 450 C390 438 268 385 265 281 Q264 248 295 222 Q319 207 351 206 Q391 158 440 187 Q460 161 490 178 Q541 194 547 248 Q641 188 693 227 Q742 252 734 322 Q690 419 524 461 Z');
  shape(ctx,ink,'M503 451 Q482 346 521 264 Q540 222 568 207 Q603 201 622 215 Q657 188 684 211 Q724 203 743 239 Q780 258 762 324 Q738 397 663 429 Q595 463 516 461 Z');
  shape(ctx,paper,'M565 259 Q599 216 620 228 Q569 251 543 339 Z M626 251 Q672 216 695 230 Q661 240 623 282 Z');
  shape(ctx,ink,'M504 451 C416 466 321 455 234 396 Q182 360 187 314 Q184 279 215 264 Q241 243 269 257 Q287 230 315 247 Q369 256 421 316 Q457 354 504 451 Z');
  shape(ctx,paper,'M222 286 Q258 266 277 282 Q245 280 213 309 Z M290 277 Q349 293 397 350 Q338 301 286 292 Z');
  shape(ctx,ink,'M497 440 Q439 389 384 392 Q344 385 312 408 Q279 427 281 455 Q266 489 302 508 Q310 552 356 555 Q395 588 450 551 Q481 516 507 467 Z');
  shape(ctx,accent,'M516 447 Q568 381 663 367 Q725 352 778 389 Q822 435 774 471 Q781 519 735 535 Q694 574 620 541 Q558 513 513 463 Z');
  shape(ctx,ink,'M523 460 Q624 476 731 451 Q694 490 653 501 Q584 501 523 460 Z');
  const lobe='M682 395 Q748 368 775 409 Q803 440 750 467 Q704 489 653 484 Q719 444 682 395 Z';
  screen(ctx,ink,lobe,[648,368,798,490],9,random,false);
  screen(ctx,paper,'M306 454 Q351 415 410 431 Q459 439 488 455 Q419 450 366 476 Q330 492 312 480 Z',[300,414,496,497],8,random);
  ctx.save(); ctx.translate(506,449);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16, r=47+random()*27;
    const x=Math.cos(a)*r, y=Math.sin(a)*r*.64;
    stroke(ctx,paper,2.4,`M0 0 Q${x*.5} ${y*.35-10} ${x} ${y}`);
    oval(ctx,ink,x,y,5.5,3.4,a);
    oval(ctx,paper,x-1.3,y-1,2,1.4,a);
  }
  oval(ctx,ink,0,0,30,20);oval(ctx,paper,0,-3,15,9);
  for(let i=0;i<8;i++) {const a=i*Math.PI/4;stroke(ctx,ink,2,`M0 -3 l${Math.cos(a)*15} ${Math.sin(a)*9}`);}
  ctx.restore(); ctx.restore();
}

const PLATES: Record<Motif, (ctx: Plate, ink: string, paper: string, accent: string, random: Random) => void> = {
  moth, fish, swallow, mountain, lighthouse, flower,
};

/** 将一组可复现的图形印在透明的 1000 × 1000 画板上，并保持外部画布状态。 */
export function drawMotif(ctx: Plate, motif: Motif, ink: string, paper: string, accent: string, seed: number): void {
  ctx.save();
  try {
    PLATES[motif](ctx,ink,paper,accent,makeRandom(seed));
  } finally {
    ctx.restore();
  }
}
