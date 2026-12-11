import type { Motif } from './art';

/** 可逐帧套印的火花题材。 */
export type LivingMotif = Motif | 'cat';

type Plate = CanvasRenderingContext2D;
interface Inks { ink: string; paper: string; accent: string }
interface Cycle { angle: number; wave: number; phase: number; variant: number }

const TAU = Math.PI * 2;
const PATHS = new Map<string, Path2D>();
const SCREENS = new Map<string, Path2D>();
const PLATE_BOUNDS = 'M0 0 H1000 V1000 H0 Z';

/** 静态刀版只解析一次，循环播放期间重用曲线。 */
function path(outline: string): Path2D {
  let result = PATHS.get(outline);
  if (!result) {
    result = new Path2D(outline);
    PATHS.set(outline, result);
  }
  return result;
}

/** 套印一块实色。 */
function solid(ctx: Plate, color: string, outline: string): void {
  ctx.fillStyle = color;
  ctx.fill(path(outline));
}

/** 在纸面或墨面刻出一条线。 */
function cut(ctx: Plate, color: string, width: number, outline: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(path(outline));
}

/** 以中心点和半径印下椭圆。 */
function oval(ctx: Plate, color: string, x: number, y: number, rx: number, ry: number, angle = 0): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,angle,0,TAU);
  ctx.fill();
}

/** 缓存规则网版并裁至给定的轮廓，防止动画时反复创建数百个网点。 */
function halftone(ctx: Plate, color: string, outline: string, x: number, y: number, width: number, height: number, spacing: number): void {
  let dots = SCREENS.get(outline);
  if (!dots) {
    dots = new Path2D();
    let row = 0;
    for (let cy = y; cy < y+height; cy += spacing*.85, row++) {
      for (let cx = x + (row%2)*spacing*.5; cx < x+width; cx += spacing) {
        const radius = spacing*(.10+.35*(1-(cx-x)/width));
        dots.moveTo(cx+radius,cy);
        dots.arc(cx,cy,radius,0,TAU);
      }
    }
    SCREENS.set(outline,dots);
  }
  ctx.save();
  ctx.clip(path(outline));
  ctx.fillStyle = color;
  ctx.fill(dots);
  ctx.restore();
}

/** 让画板内的图形绕自身关节转动。 */
function pivot(ctx: Plate, x: number, y: number, angle: number): void {
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.translate(-x,-y);
}

/** 猫尾的弧顶与火苗共同摆动，尾根始终固定在臀部。 */
function catTail(ctx: Plate, inks: Inks, cycle: Cycle): void {
  const {ink,paper,accent} = inks;
  const dx = cycle.wave * (18+cycle.variant*8);
  const dy = Math.sin(cycle.angle+.7)*12;
  ctx.fillStyle=ink;
  ctx.beginPath();
  ctx.moveTo(732,683);
  ctx.bezierCurveTo(954,665,984+dx*.25,394+dy*.25,868+dx*.55,261+dy*.7);
  ctx.bezierCurveTo(760+dx,125+dy,596+dx,227+dy,556+dx,140+dy);
  ctx.bezierCurveTo(539+dx,119+dy,521+dx,132+dy,526+dx,156+dy);
  ctx.bezierCurveTo(553+dx,270+dy,721+dx,181+dy,812+dx*.55,288+dy*.7);
  ctx.bezierCurveTo(900+dx*.25,394+dy*.25,864,565,733,564);
  ctx.closePath();
  ctx.fill();
  ctx.save();ctx.translate(dx,dy);
  pivot(ctx,541,146,cycle.wave*.10);
  solid(ctx,paper,'M540 154 C490 143 481 107 488 89 Q495 105 508 107 Q493 65 525 31 Q515 69 542 90 Q563 109 550 142 L545 153 Z');
  oval(ctx,ink,541,145,18,24,-.40);
  oval(ctx,accent,536,139,5,8,-.45);
  ctx.restore();
}

/** 把火柴变成尾巴，以独立的瞳孔、眼睑和胡须表现注视。 */
function cat(ctx: Plate, inks: Inks, cycle: Cycle): void {
  const {ink,paper,accent}=inks;
  catTail(ctx,inks,cycle);
  solid(ctx,ink,'M117 476 Q153 460 185 420 L189 253 Q190 231 204 243 L314 327 L397 201 Q405 193 407 212 L425 375 Q460 429 534 418 Q697 368 789 469 Q872 552 839 681 Q821 740 776 778 Q831 785 861 834 Q852 852 825 850 L614 844 Q591 841 593 818 Q606 793 633 777 Q559 771 500 752 Q462 784 449 829 Q447 846 424 849 L331 846 Q314 842 327 825 L362 796 L382 663 Q314 683 303 717 L304 806 L302 840 Q296 849 278 849 L137 845 Q135 823 164 808 L219 790 Q235 720 226 596 Q208 544 186 534 Q140 527 116 503 L92 486 Z');
  solid(ctx,paper,'M207 269 L260 322 L214 346 Z M384 243 L388 312 L351 320 Z');
  // 右耳用一条细刮痕压住纸色，保留硬朗的轮廓。
  solid(ctx,accent,'M379 265 L374 310 L358 313 Z');
  solid(ctx,paper,'M96 485 L132 477 L128 489 L111 495 Z');
  cut(ctx,paper,3.5,'M125 506 Q146 510 168 499');
  solid(ctx,accent,'M197 531 Q244 535 300 495 Q276 532 254 543 Q278 541 302 527 Q279 559 230 582 Q226 552 197 531 Z');
  halftone(ctx,paper,'M306 554 Q376 514 425 453 Q429 505 385 575 Q355 617 302 644 Q331 600 306 554 Z',297,450,145,202,8);
  solid(ctx,paper,'M512 678 Q568 589 666 607 Q724 620 737 681 Q708 634 660 636 Q581 628 512 678 Z');
  halftone(ctx,paper,'M690 631 Q768 646 753 715 Q741 754 705 775 Q740 722 721 682 Z',683,627,84,152,7);
  cut(ctx,paper,4,'M166 839 Q172 824 193 819 M194 841 Q204 825 225 820 M365 840 Q375 824 394 821 M778 835 Q788 822 804 822 M803 837 Q815 825 825 825');
  const blinkStart=.60+cycle.variant*.08;
  const blinkProgress=(cycle.phase-blinkStart)/.083;
  const lid=blinkProgress>0 && blinkProgress<1 ? 1-.97*Math.sin(Math.PI*blinkProgress)**2 : 1;
  ctx.save(); ctx.translate(225,412);ctx.rotate(-.16);ctx.scale(1,lid);
  solid(ctx,paper,'M-55 5 Q-13 -40 51 -12 Q22 24 -14 23 Q-35 23 -55 5 Z');
  ctx.save();ctx.clip(path('M-55 5 Q-13 -40 51 -12 Q22 24 -14 23 Q-35 23 -55 5 Z'));
  const irisX=-18+Math.sin(cycle.angle-.8)*12;
  oval(ctx,ink,irisX,1,13,26,.03);
  oval(ctx,paper,irisX-3,-10,2.8,3.2);
  ctx.restore();ctx.restore();
  ctx.save();pivot(ctx,180,488,Math.sin(cycle.angle+.4)*.023);
  cut(ctx,ink,4.5,'M185 488 Q122 455 45 449 M174 497 Q108 482 35 490 M173 510 Q116 505 66 529');
  cut(ctx,paper,2.8,'M182 483 Q167 479 154 475 M175 494 Q155 490 143 489 M177 505 Q159 503 147 505');
  ctx.restore();
}

/** 鱼跃成一座拱桥，活动胸鳍和水面的回声彼此错拍。 */
function fish(ctx: Plate, inks: Inks, cycle: Cycle): void {
  const {ink,paper,accent}=inks;
  ctx.save();pivot(ctx,525,468,cycle.wave*.035);
  // 尾鳍绕尾柄拍水，鱼身不随之缩放。
  ctx.save();pivot(ctx,255,636,Math.sin(cycle.angle+.65)*.16);
  solid(ctx,ink,'M289 604 Q201 608 123 520 Q108 612 179 680 Q129 710 90 804 Q199 776 267 682 L296 638 Z');
  solid(ctx,paper,'M231 671 Q181 731 122 759 Q174 722 213 675 Z');
  ctx.restore();
  solid(ctx,ink,'M199 678 C275 558 294 334 500 258 Q696 183 855 327 Q905 373 920 449 L876 463 L900 480 Q837 575 655 575 Q477 563 363 602 L254 683 Z');
  solid(ctx,ink,'M400 337 Q425 240 533 175 Q531 220 550 260 Z');
  solid(ctx,paper,'M261 609 Q338 391 476 308 Q567 254 669 265 Q516 285 430 380 Q323 499 261 609 Z');
  const flank='M327 554 Q482 378 678 399 Q714 404 745 422 Q669 499 501 527 Q396 544 327 580 Z';
  halftone(ctx,paper,flank,321,375,430,209,10);
  solid(ctx,accent,'M805 317 Q721 358 726 436 Q726 480 760 516 Q705 486 697 437 Q680 360 805 317 Z');
  ctx.save();pivot(ctx,613,472,Math.sin(cycle.angle+.4)*.15);
  solid(ctx,paper,'M630 458 Q575 468 516 518 Q462 566 440 641 Q563 615 619 524 Q639 493 630 458 Z');
  solid(ctx,ink,'M604 479 Q516 537 462 616 Q541 569 604 479 Z');ctx.restore();
  oval(ctx,paper,815,374,25,23,-.24);
  oval(ctx,ink,823,372,12,15,-.16);
  solid(ctx,paper,'M857 455 L916 443 L865 473 Z');
  ctx.restore();
  for (let i=0;i<3;i++) {
    ctx.save();ctx.translate(i*188+Math.sin(cycle.angle+i*.8)*14, i%2*38+cycle.wave*3);
    solid(ctx,i===1?ink:paper,'M141 747 Q204 754 260 723 Q250 739 223 752 Q286 754 323 738 Q274 772 176 766 Z');ctx.restore();
  }
}

/** 迁徙燕子如同折起的信封，远日、翅根与剪形尾羽分别运动。 */
function swallow(ctx: Plate, inks: Inks, cycle: Cycle): void {
  const {ink,paper,accent}=inks;
  oval(ctx,paper,723+cycle.wave*6,284-Math.cos(cycle.angle)*5,108,108);
  ctx.save();pivot(ctx,501,478,Math.sin(cycle.angle)*.025);
  ctx.save();pivot(ctx,493,468,-.05+cycle.wave*.085);
  solid(ctx,ink,'M512 482 Q471 345 357 267 Q228 175 151 66 Q156 271 296 425 Q384 521 491 532 Z');
  solid(ctx,paper,'M181 130 Q244 214 343 289 Q404 336 441 408 Q369 332 312 304 Q228 253 181 130 Z');
  halftone(ctx,accent,'M237 287 Q390 394 478 466 L486 502 Q362 453 287 369 Z',230,280,261,228,9);ctx.restore();
  ctx.save();pivot(ctx,510,478,-cycle.wave*.07);
  solid(ctx,ink,'M479 482 Q487 330 443 193 Q548 275 569 424 L575 477 Z');
  solid(ctx,paper,'M465 234 Q514 320 527 400 Q491 320 465 234 Z');ctx.restore();
  solid(ctx,ink,'M82 849 Q136 699 288 581 Q348 534 427 470 Q527 381 640 379 Q711 360 784 396 L922 403 L831 438 Q817 475 758 507 Q683 565 561 588 Q454 597 355 591 Q269 635 170 718 L258 614 Q171 668 82 849 Z');
  solid(ctx,paper,'M444 547 Q518 477 642 433 L687 443 Q614 494 562 537 L534 527 Z');
  solid(ctx,accent,'M468 533 L567 499 L641 445 L569 520 Z');
  solid(ctx,paper,'M729 447 Q763 454 806 433 Q789 463 750 475 Q696 503 647 543 Q656 499 685 476 Z');
  oval(ctx,paper,777,405,7.8,7.8);oval(ctx,ink,779,404,3,3);
  cut(ctx,paper,3,'M176 714 Q239 636 307 591');ctx.restore();
}

/** 绘制单侧夜蛾翅，其眼斑的轮廓也是一簇火。 */
function mothWing(ctx: Plate, inks: Inks): void {
  const {ink,paper,accent}=inks;
  solid(ctx,ink,'M-5 8 Q-30 73 -109 159 Q-182 224 -252 194 L-244 177 L-270 178 L-263 160 L-287 155 Q-293 94 -226 38 L-162 -22 Z');
  solid(ctx,paper,'M-57 56 Q-101 112 -166 159 Q-208 186 -244 170 Q-193 161 -169 126 Q-119 68 -57 56 Z');
  halftone(ctx,accent,'M-54 72 Q-146 203 -233 185 Q-199 208 -139 179 Q-80 146 -54 72 Z',-240,68,193,144,8);
  solid(ctx,ink,'M-7 -25 Q-107 -139 -388 -230 Q-413 -239 -408 -204 Q-386 -19 -271 63 Q-206 33 -147 57 Q-65 78 -4 21 Z');
  const stripe='M-389 -194 Q-317 -96 -190 -81 Q-105 -62 -31 4 Q-163 -24 -242 -34 Q-336 -47 -389 -154 Z';
  halftone(ctx,paper,stripe,-393,-203,371,216,8.5);
  solid(ctx,paper,'M-330 -96 Q-323 -53 -291 -50 Q-307 -68 -280 -92 Q-273 -99 -275 -112 Q-246 -87 -254 -57 Q-260 -29 -284 -28 Q-317 -24 -330 -60 Z');
  solid(ctx,accent,'M-203 -12 Q-126 -27 -53 17 Q-104 0 -155 13 Q-182 20 -203 22 Z');
}

/** 夜蛾前后翅绕胸部张合，火苗在第二个节拍上颤动。 */
function moth(ctx: Plate, inks: Inks, cycle: Cycle): void {
  const {ink,paper,accent}=inks;
  ctx.save();ctx.translate(494,461);ctx.rotate(-.24+cycle.variant*.13);
  for(const side of [-1,1]) {
    ctx.save();ctx.scale(side*(.92+.075*Math.cos(cycle.angle)),1);ctx.rotate(cycle.wave*.07+(side===1?.08:0));
    mothWing(ctx,inks);ctx.restore();
  }
  solid(ctx,ink,'M-23 -57 Q-46 -26 -32 5 Q-37 95 0 182 Q37 122 31 10 Q48 -29 24 -59 Q2 -78 -23 -57 Z');
  solid(ctx,paper,'M-29 -29 Q-10 -55 19 -42 L29 -24 L22 -8 L10 -26 L0 -14 L-9 -29 L-19 -12 L-22 -23 Z');
  solid(ctx,paper,'M-27 29 Q-1 45 29 24 L29 37 Q2 59 -27 43 Z M-23 82 Q2 98 24 79 L22 90 Q1 110 -21 95 Z');
  for(const side of [-1,1]) {
    ctx.save();ctx.scale(side,1);cut(ctx,ink,5,'M13 -59 Q39 -116 101 -143');
    cut(ctx,ink,3.1,'M34 -92 l-3 -23 m7 16 l1 -23 m7 15 l2 -22 m8 14 l5 -21 m6 14 l7 -20 m3 15 l13 -17 M35 -92 l16 -1 m-8 -10 l15 -1 m-5 -9 l16 -1 m-6 -8 l15 -1');ctx.restore();
  }
  ctx.restore();
  solid(ctx,ink,'M762 722 L778 710 L920 875 L907 886 Z');
  solid(ctx,paper,'M780 733 L785 730 L907 870 L904 872 Z');
  ctx.save();pivot(ctx,770,718,cycle.wave*.10);
  solid(ctx,paper,'M763 731 Q721 710 728 665 Q732 640 722 629 Q749 641 751 661 Q751 620 780 594 Q768 635 791 659 Q816 699 777 732 Z');
  oval(ctx,ink,773,721,17,23,-.55);oval(ctx,accent,768,716,4,7,-.55);ctx.restore();
}

/** 几何山脊折成信封，低日从折角徐徐探出。 */
function mountain(ctx: Plate, inks: Inks, cycle: Cycle): void {
  const {ink,paper,accent}=inks;
  ctx.save();ctx.translate(cycle.wave*28,-Math.cos(cycle.angle)*17);
  oval(ctx,paper,698,337,110,110);
  halftone(ctx,accent,'M591 350 Q698 391 801 332 Q802 412 731 440 Q642 461 599 385 Z',583,325,227,125,9);
  ctx.restore();
  solid(ctx,ink,'M40 790 L105 676 L189 571 L222 523 L270 494 L301 435 L334 466 L404 368 L445 403 L493 306 L535 246 L576 297 L621 384 L658 354 L737 454 L781 412 L862 508 L961 653 L962 797 Q715 829 566 765 Q414 731 281 800 Q172 852 40 831 Z');
  solid(ctx,paper,'M104 696 L221 542 L269 508 L298 457 L316 481 L297 477 L271 536 L247 547 L222 592 L224 565 L187 608 Z');
  solid(ctx,paper,'M331 490 L405 387 L444 424 L492 329 L535 266 L509 359 L515 354 L492 414 L464 443 L470 411 L446 449 L418 423 L393 443 L402 415 Z');
  solid(ctx,paper,'M545 272 L575 317 L600 369 L574 343 L585 386 L561 366 Z M625 428 L658 378 L694 423 L666 412 L672 434 L650 415 Z M731 498 L780 431 L813 475 L784 455 L777 479 L768 465 Z');
  halftone(ctx,accent,'M70 743 Q212 601 275 543 L248 595 L296 566 L381 464 L333 552 L353 541 L298 625 L212 698 Z',62,454,325,300,8);
  solid(ctx,accent,'M340 656 L448 499 L432 544 L464 526 L439 566 L476 539 L429 605 L389 636 L417 601 Z M550 540 L625 444 L602 490 L625 476 L589 523 L603 519 L559 561 L535 571 Z');
  solid(ctx,paper,'M104 738 L338 655 L522 732 L742 608 L928 681 L744 634 L524 758 L336 679 Z');
  solid(ctx,accent,'M101 763 L328 698 L264 740 L302 724 L262 768 L142 793 Z');
  halftone(ctx,paper,'M579 758 L746 656 L916 709 Q793 680 755 683 Q693 711 599 769 Z',570,651,355,129,9);
}

/** 灯塔是一根倒竖的火柴，旋转光束与浪花独立运动。 */
function lighthouse(ctx: Plate, inks: Inks, cycle: Cycle): void {
  const {ink,paper,accent}=inks;
  const open=.57+.43*Math.cos(cycle.angle);
  ctx.save();ctx.translate(650,314);ctx.scale(open+.12,.78+.22*open);ctx.rotate(cycle.wave*.055);
  solid(ctx,paper,'M0 -7 L-651 -197 L-648 180 L0 7 Z');
  halftone(ctx,accent,'M-637 -173 L-32 -8 L-638 -90 Z',-644,-179,622,178,9);ctx.restore();
  solid(ctx,ink,'M474 785 L591 380 L692 380 L724 753 L763 795 L756 818 L440 812 Z');
  solid(ctx,paper,'M600 405 L651 400 L649 474 L579 507 Z M565 563 L658 520 L664 593 L546 645 Z M529 703 L671 641 L679 713 L515 757 Z');
  halftone(ctx,accent,'M659 408 L676 402 L700 731 L679 735 Z',653,399,53,347,7);
  solid(ctx,ink,'M554 371 L724 371 L718 391 L557 394 Z M583 298 L687 298 L689 360 L581 362 Z M563 296 Q598 273 612 246 L638 213 L645 185 L655 215 Q676 235 688 258 L711 286 L715 297 Z');
  solid(ctx,paper,'M596 309 L619 308 L619 348 L592 350 Z M629 308 L656 307 L659 346 L630 348 Z');
  oval(ctx,paper,644,323,17+open*7,22);
  cut(ctx,ink,4.8,'M555 370 L555 349 L721 346 L723 372 M575 350 L575 367 M701 348 L703 369');
  solid(ctx,ink,'M22 787 L119 754 L188 769 L274 729 L337 731 L416 695 L459 711 L561 679 L621 691 L674 680 L730 700 L787 685 L841 711 L952 742 L978 786 L928 810 L771 797 L699 820 L569 798 L432 830 L306 811 L178 839 L42 817 Z');
  solid(ctx,accent,'M153 783 L275 750 L339 750 L270 767 L291 768 L214 795 Z');
  for(let i=0;i<3;i++) {
    ctx.save();ctx.translate(i*201+Math.sin(cycle.angle+i*.8)*17, i%2*17);
    solid(ctx,i===1?ink:paper,'M125 864 Q186 872 239 849 L218 866 L303 865 Q235 881 153 878 Z');ctx.restore();
  }
}

/** 将花冠画成转动的唱片，叶柄和花茎随花头轻轻摇摆。 */
function flower(ctx: Plate, inks: Inks, cycle: Cycle): void {
  const {ink,paper,accent}=inks;
  ctx.save();pivot(ctx,535,897,cycle.wave*.044);
  solid(ctx,ink,'M530 909 Q616 740 513 586 Q466 521 458 443 L476 436 Q484 511 531 572 Q640 727 550 911 Z');
  solid(ctx,ink,'M572 730 Q642 640 750 643 L732 660 L702 670 L721 669 L697 684 L708 685 Q665 704 627 703 Q605 712 577 744 Z');
  solid(ctx,paper,'M604 708 Q662 667 718 655 Q667 674 604 708 Z');
  solid(ctx,ink,'M578 789 Q514 697 384 694 Q419 752 497 757 L481 748 Q545 759 571 804 Z');
  cut(ctx,paper,3.3,'M415 711 Q476 718 519 747');
  ctx.save();pivot(ctx,465,458,cycle.wave*.055);
  // 花瓣的尖端和大小各异，旋转中心唱片时花朵本身保持平面。
  solid(ctx,ink,'M446 475 Q361 483 255 432 Q159 384 160 322 Q159 273 210 265 Q228 220 285 242 Q330 220 370 251 Q390 179 447 161 Q494 141 525 181 Q553 165 587 195 Q621 221 603 263 Q694 235 755 283 Q808 321 770 370 Q801 409 767 442 Q731 494 656 492 Q693 555 646 593 Q610 635 566 605 Q521 637 486 605 Q454 582 450 552 Q381 596 330 563 Q286 539 309 502 Q338 461 398 454 Z');
  solid(ctx,paper,'M190 310 Q218 279 256 275 Q309 272 351 313 Q287 286 254 305 Q213 329 190 310 Z M383 273 Q399 214 450 189 Q475 177 490 191 Q428 200 383 273 Z');
  solid(ctx,accent,'M564 277 Q652 251 705 274 Q745 289 750 313 Q677 287 618 311 Q584 322 548 315 Z M535 521 Q586 534 655 479 Q640 541 561 566 Z');
  halftone(ctx,paper,'M178 341 Q235 360 286 346 Q343 336 398 380 L406 410 Q322 378 256 394 Q193 404 178 341 Z',171,331,243,87,8);
  halftone(ctx,paper,'M330 495 Q388 503 438 475 Q455 506 415 530 Q350 564 326 531 Z',322,466,133,101,7);
  oval(ctx,paper,472,408,105,102,-.20);
  oval(ctx,ink,472,408,93,90,-.20);
  ctx.save();ctx.translate(472,408);ctx.rotate(cycle.angle);
  cut(ctx,paper,3,'M-69 21 A73 72 0 0 1 -7 -72 M37 -62 A72 72 0 0 1 69 19 M-59 10 A60 60 0 0 1 -13 -58 M56 13 A57 57 0 0 1 20 54 M-43 12 A46 45 0 0 1 -20 -40');
  oval(ctx,accent,0,0,28,28);oval(ctx,paper,0,0,6.5,6.5);ctx.restore();
  ctx.restore();ctx.restore();
}

type PrintPlate = (ctx: Plate, inks: Inks, cycle: Cycle) => void;
const LIVING_PLATES: Record<LivingMotif, PrintPlate> = {cat,fish,swallow,moth,mountain,lighthouse,flower};

/** 在 1000 × 1000 的透明图层绘制一帧，phase 为一个循环中的归一化时间。 */
export function drawLivingArt(ctx: Plate, motif: LivingMotif, ink: string, paper: string, accent: string, seed: number, phase: number): void {
  const time = Number.isFinite(phase) ? ((phase % 1) + 1) % 1 : 0;
  const variant = (Math.imul(seed ^ (seed >>> 13),2654435761) >>> 0)/4294967296;
  const angle = time*TAU;
  ctx.save();
  try {
    // 灯束延伸至版心之外，先裁去越界的墨色，保护外部排版。
    ctx.clip(path(PLATE_BOUNDS));
    // 微妙的套版倾角固定在种子上，只有内部关节跟随时间变化。
    pivot(ctx,500,500,(variant-.5)*.065);
    LIVING_PLATES[motif](ctx,{ink,paper,accent},{phase:time,angle,wave:Math.sin(angle),variant});
  } finally {
    ctx.restore();
  }
}
