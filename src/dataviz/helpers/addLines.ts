export default function addLines(
  data: { [key: string]: unknown }[],
  y: string,
  yMin: number,
  yMax: number,
  color: string,
  chartData: string[][],
  options: {
    width: number;
    height: number;
  },
) {
  const bins = new Map<number, { sum: number; count: number }>();
  for (let i = 0; i < data.length; i++) {
    const xIndexRaw = Math.round((i / (data.length - 1)) * options.width);
    const xIndex = Math.min(xIndexRaw, options.width - 1);
    // yValue is guaranteed to be a number due to upfront validation
    const yValue = data[i][y];
    if (typeof yValue !== "number") throw new Error("Expected a numeric y value");

    let yIndexRaw: number;
    if (yMax === yMin) {
      // All values are the same, place them in the middle of the chart
      yIndexRaw = Math.round(options.height / 2);
    } else {
      yIndexRaw = Math.round(((yValue - yMin) / (yMax - yMin)) * options.height);
    }
    const yIndex = Math.min(yIndexRaw, options.height - 1);

    const bin = bins.get(xIndex);
    if (bin) {
      bin.sum += yIndex;
      bin.count++;
    } else {
      bins.set(xIndex, { sum: yIndex, count: 1 });
    }
  }

  const avgValues: { y: number | null }[] = [];
  let previousY: number | null = null;
  for (let x = 0; x < options.width; x++) {
    const bin = bins.get(x);
    if (bin) previousY = Math.min(Math.round(bin.sum / bin.count), options.height - 1);
    avgValues.push({ y: previousY });
  }

  drawLine(avgValues, chartData, color, options);
}

function draw(
  chartData: string[][],
  currY: number | null,
  nextY: number | null,
  x: number,
  color: string,
  options: { height: number },
) {
  if (typeof currY === "number" && typeof nextY === "number") {
    if (nextY === currY) {
      chartData[options.height - currY - 1][x] = `${color}─\x1b[0m`;
    } else if (nextY < currY) {
      chartData[options.height - currY - 1][x] = `${color}┐\x1b[0m`;
      for (let y = currY - 1; y > nextY; y--) {
        chartData[options.height - y - 1][x] = `${color}│\x1b[0m`;
      }
      chartData[options.height - nextY - 1][x] = `${color}└\x1b[0m`;
    } else if (nextY > currY) {
      chartData[options.height - currY - 1][x] = `${color}┘\x1b[0m`;
      for (let y = currY + 1; y < nextY; y++) {
        chartData[options.height - y - 1][x] = `${color}│\x1b[0m`;
      }
      chartData[options.height - nextY - 1][x] = `${color}┌\x1b[0m`;
    } else {
      throw new Error("This should not happen.");
    }
  } else if (typeof currY === "number") {
    chartData[options.height - currY - 1][x] = "•";
  }
}

function drawLine(
  avgValues: { y: number | null }[],
  chartData: string[][],
  color: string,
  options: { width: number; height: number },
) {
  for (let x = 0; x < avgValues.length; x++) {
    if (x === options.width - 1) {
      continue;
    } else {
      const currY = avgValues[x].y;
      const nextY = avgValues[x + 1].y;

      draw(chartData, currY, nextY, x, color, options);
    }
  }
}
