import numpy as np

PASS_SPEED = 14.0
SAMPLE_FRACTIONS = np.array([0.2, 0.4, 0.5, 0.6, 0.8])


def norm(vectors):
    return np.linalg.norm(vectors, axis=-1)


def unit(vectors):
    return vectors / np.maximum(norm(vectors)[..., None], 1e-8)


def arrival_time(points, position, velocity, speed, acceleration, reaction, reach=0.65):
    """Earliest straight-line arrival under a speed cap, with projected current velocity."""
    delta = points - position
    distance = np.maximum(norm(delta) - reach, 0)
    initial = np.minimum(np.sum(unit(delta) * velocity, axis=-1), speed)
    time_to_cap = (speed - initial) / acceleration
    distance_to_cap = (initial + speed) * time_to_cap / 2
    accelerating = (np.sqrt(initial**2 + 2 * acceleration * distance) - initial) / acceleration
    cruising = time_to_cap + (distance - distance_to_cap) / speed
    moving = np.where(distance <= distance_to_cap, accelerating, cruising)
    return np.where(distance == 0, 0, reaction + moving)


def lane_margin(start, end, defenders, velocity, speed, acceleration, reaction, ball_speed=PASS_SPEED):
    """Defender arrival minus ball arrival, in seconds, at the riskiest sampled point."""
    displacement = end - start
    samples = start[..., None, :] + SAMPLE_FRACTIONS[:, None] * displacement[..., None, :]
    times = norm(displacement)[..., None] * SAMPLE_FRACTIONS / ball_speed
    arrival = arrival_time(
        samples[..., :, None, :], defenders[..., None, :, :], velocity[..., None, :, :],
        speed[..., None, :], acceleration[..., None, :], reaction[..., None, :],
    )
    return np.min(arrival - times[..., :, None], axis=(-2, -1))


def wilson(successes, count, z=1.959963984540054):
    rate = successes / count
    denominator = 1 + z**2 / count
    center = (rate + z**2 / (2 * count)) / denominator
    radius = z * np.sqrt(rate * (1 - rate) / count + z**2 / (4 * count**2)) / denominator
    lower = 0.0 if successes == 0 else float(max(0, center - radius))
    upper = 1.0 if successes == count else float(min(1, center + radius))
    return lower, upper
