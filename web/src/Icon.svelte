<script lang="ts">
  // Íconos de línea de 24 px, en el color del texto.
  const D = {
    gps: "M4 10a8 8 0 0 0 10 10M7 10a5 5 0 0 0 7 7M12 12l3-3M10.5 5.5l3-3 3 3-3 3zM15.5 10.5l3-3 3 3-3 3zM13.5 8.5l2-2 2 2-2 2z", pin: "M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.900 7 11 7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z",
    bt: "M7 7l10 10-5 4V3l5 4L7 17", power: "M13 2.500 5 13.500h6l-1 8 8-11h-6z", csc: "M20 11a8 8 0 0 0-14.500-3.700L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 3.700L20 15M20 20v-5h-5M12 13.200a1.200 1.200 0 1 0 0-2.400 1.200 1.200 0 0 0 0 2.400z",
    spd: "M4.500 18a9 9 0 1 1 15 0M12 14l4-5M12 15.200a1.200 1.200 0 1 0 0-2.400 1.200 1.200 0 0 0 0 2.400z", hr: "M12 20.500S3.500 15.500 3.500 9.300A4.600 4.600 0 0 1 12 6.900a4.600 4.600 0 0 1 8.500 2.400c0 6.200-8.500 11.200-8.500 11.200zM3.800 11.500H8l1.500-3 2.500 6 1.700-3h6.500",
    tip: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.800 10.700c.7.600.8 1.300.8 2.300h6c0-1 .1-1.700.8-2.300A6 6 0 0 0 12 3z", warn: "M12 4 2.800 20h18.400zM12 10v4.500M12 17.300v.1", screen: "M4 4.500h16v12H4zM9 20h6M12 16.500V20", go: "M9 5l7 7-7 7", plus: "M12 5v14M5 12h14",
    bike: "M6 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM18 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM6 16l3.500-7h6L18 16M9.500 9l3 7H6M12.500 16l3-7-1-3H17M8 6.500h3", map: "M9 4 3 6.500v14L9 18l6 2.500 6-2.500V4l-6 2.500zM9 4v14M15 6.500v14", user: "M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c0-4 3.400-6 7.500-6s7.500 2 7.500 6z",
  };
  let { n, size = 24 }: { n: keyof typeof D; size?: number } = $props();
</script>
<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={D[n]} /></svg>
<style>svg{display:block;flex:none}</style>
