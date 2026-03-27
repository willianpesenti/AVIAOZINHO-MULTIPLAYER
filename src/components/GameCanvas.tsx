import React, { useEffect, useRef } from 'react';

interface GameCanvasProps {
  multiplier: number;
  isFlying: boolean;
  gameState: 'idle' | 'flying' | 'crashed' | 'cashed_out';
  countdown: number;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({ multiplier, isFlying, gameState, countdown }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(null);
  const planeImageRef = useRef<HTMLImageElement | null>(null);
  const sceneryRef = useRef<{ x: number; y: number; type: 'cloud' | 'tree' }[]>([]);
  const offsetRef = useRef(0);
  const crashFrameRef = useRef(0);
  const flightStartTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (isFlying && flightStartTimeRef.current === null) {
      flightStartTimeRef.current = Date.now();
    } else if (!isFlying && gameState !== 'cashed_out' && gameState !== 'crashed') {
      flightStartTimeRef.current = null;
    }
  }, [isFlying, gameState]);

  useEffect(() => {
    if (gameState === 'idle') {
      crashFrameRef.current = 0;
    }
  }, [gameState]);

  useEffect(() => {
    const img = new Image();
    img.src = 'https://lh3.googleusercontent.com/d/1G2akkzH8vUL4me7bhG0itcW79EfRk9PW';
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      planeImageRef.current = img;
    };

    // Initialize scenery
    const initialScenery = [];
    for (let i = 0; i < 15; i++) {
      initialScenery.push({
        x: Math.random() * 200,
        y: 20 + Math.random() * 60,
        type: Math.random() > 0.7 ? 'tree' : 'cloud' as const
      });
    }
    sceneryRef.current = initialScenery;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      const container = canvas.parentElement;
      if (container) {
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
      }
    };

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    const drawPixelCloud = (x: number, y: number) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      const p = 4; // pixel size
      const blocks = [[1,0],[2,0],[0,1],[1,1],[2,1],[3,1],[1,2],[2,2]];
      blocks.forEach(([bx, by]) => ctx.fillRect(x + bx * p, y + by * p, p, p));
    };

    const drawPixelTree = (x: number, y: number) => {
      ctx.fillStyle = '#065f46'; // Dark green
      const p = 4;
      const blocks = [[1,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2],[1,3]];
      blocks.forEach(([bx, by]) => ctx.fillRect(x + bx * p, y + by * p, p, p));
    };

    const drawStars = (alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'white';
      for (let i = 0; i < 50; i++) {
        const x = (Math.abs(Math.sin(i * 123.45)) * canvas.width);
        const y = (Math.abs(Math.cos(i * 678.90)) * canvas.height);
        const size = (Math.sin(Date.now() / 500 + i) * 0.5 + 0.5) * 2;
        ctx.fillRect(x, y, size, size);
      }
      ctx.restore();
    };

    const drawAirport = (offset: number, altitude: number) => {
      const baseRunwayY = canvas.height - 60;
      const runwayY = baseRunwayY + altitude;
      
      if (runwayY > canvas.height + 100) return; // Optimization: don't draw if off-screen

      ctx.fillStyle = '#333'; // Runway
      ctx.fillRect(0, runwayY, canvas.width, 60);
      
      // Runway markings
      ctx.fillStyle = '#fbbf24';
      for (let i = 0; i < canvas.width + 200; i += 80) {
        ctx.fillRect(i - (offset % 80), runwayY + 28, 40, 6);
      }

      // Airport building (only at start)
      if (offset < canvas.width * 1.5) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(100 - offset, runwayY - 80, 120, 80);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(120 - offset, runwayY - 60, 15, 15);
        ctx.fillRect(180 - offset, runwayY - 60, 15, 15);
      }
    };

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Calculate altitude based on multiplier - smoother climb
      const altitude = (isFlying || gameState === 'cashed_out' || gameState === 'crashed')
        ? (multiplier - 1) * 150 
        : 0;

      // Sky Variation Logic
      const flightDuration = flightStartTimeRef.current ? (Date.now() - flightStartTimeRef.current) / 1000 : 0;
      const cycleDuration = 15; // 5s Day, 5s Night, 5s Space
      const timeInCycle = flightDuration % cycleDuration;
      
      let currentSky = 0; // 0: Day, 1: Night, 2: Space
      let nextSky = 0;
      let transitionAlpha = 0;

      if (timeInCycle < 5) {
        currentSky = 0;
        nextSky = 1;
        transitionAlpha = Math.max(0, (timeInCycle - 4) / 1); // Fade in last 1s
      } else if (timeInCycle < 10) {
        currentSky = 1;
        nextSky = 2;
        transitionAlpha = Math.max(0, (timeInCycle - 9) / 1);
      } else {
        currentSky = 2;
        nextSky = 0;
        transitionAlpha = Math.max(0, (timeInCycle - 14) / 1);
      }

      const getSkyColors = (sky: number, alt: number) => {
        const skyProgress = Math.min(alt / 1000, 1);
        if (sky === 0) { // Day
          return {
            top: [14 - skyProgress * 10, 165 - skyProgress * 100, 233 - skyProgress * 100],
            bottom: [56 - skyProgress * 20, 189 - skyProgress * 80, 248 - skyProgress * 80]
          };
        } else if (sky === 1) { // Night
          return {
            top: [15, 23, 42],
            bottom: [30, 41, 59]
          };
        } else { // Space
          return {
            top: [2, 6, 23],
            bottom: [0, 0, 0]
          };
        }
      };

      const currentColors = getSkyColors(currentSky, altitude);
      const nextColors = getSkyColors(nextSky, altitude);

      const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
      const topColor = `rgb(${Math.floor(lerp(currentColors.top[0], nextColors.top[0], transitionAlpha))}, ${Math.floor(lerp(currentColors.top[1], nextColors.top[1], transitionAlpha))}, ${Math.floor(lerp(currentColors.top[2], nextColors.top[2], transitionAlpha))})`;
      const bottomColor = `rgb(${Math.floor(lerp(currentColors.bottom[0], nextColors.bottom[0], transitionAlpha))}, ${Math.floor(lerp(currentColors.bottom[1], nextColors.bottom[1], transitionAlpha))}, ${Math.floor(lerp(currentColors.bottom[2], nextColors.bottom[2], transitionAlpha))})`;

      const skyGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
      skyGradient.addColorStop(0, topColor);
      skyGradient.addColorStop(1, bottomColor);
      ctx.fillStyle = skyGradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Stars
      let starsAlpha = 0;
      if (currentSky === 1) starsAlpha = 1 - transitionAlpha;
      else if (nextSky === 1) starsAlpha = transitionAlpha;
      else if (currentSky === 2) starsAlpha = 1 - transitionAlpha;
      else if (nextSky === 2) starsAlpha = transitionAlpha;
      if (starsAlpha > 0) drawStars(starsAlpha);

      if (isFlying || gameState === 'cashed_out') {
        offsetRef.current += 8 + (multiplier - 1) * 2;
      }

      // Scenery - Vertical/Diagonal drift (Enhanced for climbing)
      sceneryRef.current.forEach(item => {
        // Horizontal movement
        let x = (item.x - (offsetRef.current * 0.4)) % 200;
        // Vertical movement (climbing effect: objects move DOWN)
        // We add altitude to the Y position to simulate climbing
        let y = (item.y + (offsetRef.current * 0.1) + (altitude * 0.5)) % 120;
        
        if (x < -20) item.x += 200;
        if (y > 120) item.y -= 120;
        
        const screenX = (x / 100) * canvas.width;
        const screenY = (y / 100) * canvas.height;
        
        // Only draw if it's a cloud (trees should stay near the ground)
        if (item.type === 'cloud') {
          drawPixelCloud(screenX, screenY);
        } else if (altitude < 100) {
          // Trees only visible at low altitude
          ctx.globalAlpha = Math.max(0, 1 - (altitude / 100));
          drawPixelTree(screenX, screenY + altitude);
          ctx.globalAlpha = 1;
        }
      });

      drawAirport(offsetRef.current, altitude);

      // Multiplier Display - FIXED AT TOP
      ctx.save();
      const multiplierX = canvas.width / 2;
      const multiplierY = canvas.height * 0.3;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontSize = Math.min(canvas.width / 4, 120); // LARGER
      ctx.font = `bold ${fontSize}px sans-serif`; // BOLD
      
      if (gameState === 'crashed') {
        ctx.fillStyle = '#ef4444'; // Red
      } else if (isFlying || gameState === 'cashed_out') {
        ctx.fillStyle = '#fbbf24'; // Gold
        const pulse = 1 + Math.sin(Date.now() / 150) * 0.08;
        ctx.translate(multiplierX, multiplierY);
        ctx.scale(pulse, pulse);
        ctx.translate(-multiplierX, -multiplierY);
      } else {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
      }
      ctx.fillText(`${multiplier.toFixed(2)}x`, multiplierX, multiplierY);
      ctx.restore();

      // Plane
      if (planeImageRef.current) {
        ctx.save();
        const runwayY = canvas.height - 60;
        const centerX = canvas.width / 2;
        const centerY = canvas.height * 0.7; // Lower center to avoid multiplier
        
        let planeX = 150;
        let planeY = runwayY - 30;

        if (isFlying || gameState === 'cashed_out' || gameState === 'crashed') {
          // Progress from 0 to 1 as multiplier increases
          const progress = Math.min((multiplier - 1) * 2, 1);
          
          // Fixed target position on screen
          const targetX = canvas.width / 2;
          const targetY = canvas.height * 0.7;
          
          // Smoothly move from runway position to target position
          planeX = 150 + (targetX - 150) * progress;
          
          // During takeoff, planeY moves from runway to targetY
          // Once airborne (progress=1), it stays at targetY while runway moves down
          const initialY = runwayY - 30;
          planeY = initialY + (targetY - initialY) * progress;
        }

        // Crash fly-off animation
        if (gameState === 'crashed' || (gameState === 'cashed_out' && !isFlying && multiplier >= 1.1)) {
          crashFrameRef.current += 1;
          planeX += crashFrameRef.current * 15;
          planeY -= crashFrameRef.current * 10;
        }

        // Shake and float
        if (isFlying) {
          planeX += (Math.random() - 0.5) * 4;
          // Vertical oscillation
          planeY += Math.sin(Date.now() / 400) * 10;
        }

        const img = planeImageRef.current;
        const aspectRatio = img.width / img.height;
        const size = 120;
        let dw = size, dh = size / aspectRatio;
        
        ctx.translate(planeX, planeY);
        // Tilted up more as it climbs
        const tilt = isFlying ? -Math.PI / 8 : (gameState === 'crashed' ? -Math.PI / 6 : 0);
        ctx.rotate(tilt); 
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();

        // Status Messages on Canvas
        if (gameState === 'crashed' || gameState === 'cashed_out') {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = 'bold 40px sans-serif';
          
          const msg = gameState === 'crashed' ? 'CRASH!' : `+${multiplier.toFixed(0)}`;
          const bgColor = gameState === 'crashed' ? '#ef4444' : '#fbbf24';
          const textColor = gameState === 'crashed' ? '#ffffff' : '#064e3b';
          
          const metrics = ctx.measureText(msg);
          const padding = 20;
          const rectW = metrics.width + padding * 2;
          const rectH = 60;
          
          ctx.fillStyle = bgColor;
          ctx.beginPath();
          ctx.roundRect(canvas.width / 2 - rectW / 2, canvas.height / 2 - rectH / 2, rectW, rectH, 12);
          ctx.fill();
          
          ctx.fillStyle = textColor;
          ctx.fillText(msg, canvas.width / 2, canvas.height / 2);
          ctx.restore();
        }

        // Countdown Display
        if (countdown > 0) {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = 'bold 30px sans-serif';
          ctx.fillStyle = '#ffffff';
          ctx.fillText(`Próxima decolagem em ${countdown}...`, canvas.width / 2, canvas.height / 2 + 80);
          ctx.restore();
        }
      }

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [isFlying, gameState, multiplier]);

  return (
    <div className="relative w-full h-full bg-[#064e3b] overflow-hidden rounded-2xl border-2 border-yellow-500/50 shadow-2xl">
      <canvas ref={canvasRef} className="w-full h-full" />
    </div>
  );
};
