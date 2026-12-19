# typed: strict

class TrainingPhilosophy < ApplicationRecord
  extend T::Sig

  DAYS_PER_WEEK = 7
  MAX_SESSION_TARGET = 2_147_483_647

  validates :athlete_id, presence: true
  validates :active_days_per_week, numericality: { only_integer: true, in: 0..DAYS_PER_WEEK }
  validates :cardio_sessions_per_week, :strength_sessions_per_week,
    numericality: { only_integer: true, in: 0..MAX_SESSION_TARGET }

  sig { returns(Integer) }
  def rest_days_per_week
    DAYS_PER_WEEK - active_days_per_week
  end
end
