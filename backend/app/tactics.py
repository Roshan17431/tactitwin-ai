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


def lane_arrivals(start, end, defenders, velocity, speed, acceleration, reaction, ball_speed=PASS_SPEED):
    """Segment sample points and defender arrival minus ball arrival in seconds."""
    displacement = end - start
    samples = start[..., None, :] + SAMPLE_FRACTIONS[:, None] * displacement[..., None, :]
    times = norm(displacement)[..., None] * SAMPLE_FRACTIONS / ball_speed
    arrival = arrival_time(
        samples[..., :, None, :], defenders[..., None, :, :], velocity[..., None, :, :],
        speed[..., None, :], acceleration[..., None, :], reaction[..., None, :],
    )
    return samples, arrival - times[..., :, None]


def lane_margin(start, end, defenders, velocity, speed, acceleration, reaction, ball_speed=PASS_SPEED):
    _, margins = lane_arrivals(start, end, defenders, velocity, speed, acceleration, reaction, ball_speed)
    return np.min(margins, axis=(-2, -1))


def shot_factors(origin, goal_x, center, goal_width, defenders, keeper):
    """Return geometric shot factors using metres and radians."""
    depth = np.maximum(np.abs(goal_x - origin[..., 0]), 1e-8)
    distance = norm(origin - [goal_x, center])
    lower = center - goal_width / 2
    upper = center + goal_width / 2
    opening = np.arctan2(upper - origin[..., 1], depth) - np.arctan2(lower - origin[..., 1], depth)
    pressure_distance = norm(origin[..., None, :] - defenders).min(axis=-1)
    cover = 0
    clearance = None
    if keeper is not None:
        toward_goal = np.sign(goal_x - origin[..., 0])
        fraction = np.clip((keeper[..., 0] - origin[..., 0]) * toward_goal / depth, 0, 1)
        aim = origin[..., 1] + (center - origin[..., 1]) * fraction
        clearance = np.abs(keeper[..., 1] - aim)
        cover = np.clip(1 - clearance / (goal_width / 2 + 0.5), 0, 1)
    proxy = (
        0.96 * np.exp(-distance / 24) * (0.70 + 0.30 * np.clip(opening / 0.36, 0, 1))
        * (0.52 + 0.48 * np.clip(pressure_distance / 4, 0, 1)) * (1 - 0.14 * cover)
    )
    return np.clip(proxy, 0, 1), distance, opening, pressure_distance, clearance


def wilson(successes, count, z=1.959963984540054):
    rate = successes / count
    denominator = 1 + z**2 / count
    center = (rate + z**2 / (2 * count)) / denominator
    radius = z * np.sqrt(rate * (1 - rate) / count + z**2 / (4 * count**2)) / denominator
    lower = 0.0 if successes == 0 else float(max(0, center - radius))
    upper = 1.0 if successes == count else float(min(1, center + radius))
    return lower, upper
