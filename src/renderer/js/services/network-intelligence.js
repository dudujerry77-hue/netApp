function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function scoreRange(value, best, worst) {
  if (best > worst) return clamp(((value - worst) / (best - worst)) * 100);
  return clamp(((worst - value) / (worst - best)) * 100);
}

const bandScores = {
  'LTE B3': 76,
  'LTE B7': 82,
  'LTE B20': 62,
  'LTE B28': 68,
  'LTE B1': 72,
  'LTE B8': 58
};

export function calculateNetworkHealth(router) {
  const signalDbmScore = scoreRange(router.signalDbm, -70, -115);
  const rsrpScore = scoreRange(router.rsrp, -80, -120);
  const rsrqScore = scoreRange(router.rsrq, -6, -18);
  const sinrScore = scoreRange(router.sinr, 25, 0);
  const bandScore = bandScores[router.band] || 55;
  const downloadScore = scoreRange(router.downloadMbps, 35, 1);
  const uploadScore = scoreRange(router.uploadMbps, 12, 0.3);
  const latencyScore = scoreRange(router.pingMs, 35, 220);
  const jitterScore = scoreRange(router.jitterMs, 5, 80);
  const lossScore = scoreRange(router.packetLossPercent, 0, 8);

  const weighted =
    signalDbmScore * 0.08 +
    rsrpScore * 0.12 +
    rsrqScore * 0.11 +
    sinrScore * 0.17 +
    bandScore * 0.08 +
    downloadScore * 0.16 +
    uploadScore * 0.08 +
    latencyScore * 0.1 +
    jitterScore * 0.04 +
    lossScore * 0.06;

  const score = Math.round(clamp(router.online ? weighted : 0));
  return {
    score,
    grade: score >= 80 ? 'Excellent' : score >= 65 ? 'Good' : score >= 45 ? 'Fair' : 'Poor',
    components: {
      signalDbmScore,
      rsrpScore,
      rsrqScore,
      sinrScore,
      bandScore,
      downloadScore,
      uploadScore,
      latencyScore,
      jitterScore,
      lossScore
    },
    diagnostics: buildDiagnostics(router, score)
  };
}

function buildDiagnostics(router, score) {
  const diagnostics = [];

  if (!router.online) {
    diagnostics.push({
      reason: 'Internet disconnected',
      detail: 'The WAN session is offline.',
      recommendation: 'Check SIM status, router power, and the carrier connection.'
    });
  }

  if (router.sinr < 8) {
    diagnostics.push({
      reason: 'Weak SINR',
      detail: `SINR is ${router.sinr} dB, which indicates interference or poor radio clarity.`,
      recommendation: 'Move router closer to a window and away from electronics.'
    });
  }

  if (router.rsrq < -13) {
    diagnostics.push({
      reason: 'High tower congestion',
      detail: `RSRQ is ${router.rsrq} dB, suggesting tower load or poor LTE quality.`,
      recommendation: 'Try a different LTE band or test again during off-peak hours.'
    });
  }

  if (router.packetLossPercent > 2) {
    diagnostics.push({
      reason: 'High packet loss',
      detail: `${router.packetLossPercent}% packet loss is affecting stability.`,
      recommendation: 'Reboot the router and check whether the issue follows a specific band.'
    });
  }

  if (router.pingMs > 120) {
    diagnostics.push({
      reason: 'High latency',
      detail: `Ping is ${router.pingMs} ms, which can make browsing and calls feel slow.`,
      recommendation: 'Internet tower is congested. Retest after moving the router or changing band.'
    });
  }

  if ((bandScores[router.band] || 55) < 65) {
    diagnostics.push({
      reason: 'Poor LTE band',
      detail: `${router.band} may offer better coverage but lower capacity.`,
      recommendation: 'Try locking to LTE B3 or B7 if your router firmware supports band selection.'
    });
  }

  if (router.signalDbm < -105 || router.signal < 40) {
    diagnostics.push({
      reason: 'Weak signal',
      detail: `Signal is ${router.signal}% (${router.signalDbm} dBm).`,
      recommendation: 'Place the router higher and closer to a window.'
    });
  }

  if (score < 50 && diagnostics.length === 0) {
    diagnostics.push({
      reason: 'Likely network congestion',
      detail: 'Radio signal is acceptable, but speed and latency are underperforming.',
      recommendation: 'Internet tower is congested. Compare results at another time of day.'
    });
  }

  return diagnostics.slice(0, 4);
}

export function estimateDaysRemaining(dataPlan) {
  const averageDaily = Math.max(dataPlan.averageDailyUsageGb || dataPlan.usedGb / 14 || 0.1, 0.1);
  return Math.max(0, Math.floor(dataPlan.remainingGb / averageDaily));
}
