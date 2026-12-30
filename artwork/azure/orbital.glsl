// A distant rescue beacon travels with the projected surface. Its light
// stays local to the city. The only encounter takes place below the clouds.
   float signalGate=gate(arrival,2.57,3.31,5.48,6.29);
   if(signalGate>.001){
    vec2 deltaSite=(uv-lock+cam)*st;
    float dist=length(deltaSite);
    float rScale=min(.078,rPlanet*.154);
    float wave=dist/max(rScale,.001);
    float cycle=fract((arrival-2.57)*.89);
    float sweepRing=bell((wave-.116-.88*cycle)*36.)*sin(3.141593*cycle);
    float locator=bell((wave-.269)*45.)*.58;
    float glow=.761+.239*cos(5.59*(arrival-2.7));
    vec3 signalLight=vec3(1.,.552,.215);
    behind*=1.-signalGate*.22*bell(wave*1.57);
    behind+=signalGate*(vec3(1.,.859,.562)*bell(wave*13.7)*glow*1.34+
      signalLight*(sweepRing*.97+locator+.55*glow*bell(wave*3.64)));
   }
