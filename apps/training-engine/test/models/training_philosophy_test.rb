# typed: true

require "test_helper"

class TrainingPhilosophyTest < ActiveSupport::TestCase
  test "derives rest days without treating session targets as days" do
    philosophy = TrainingPhilosophy.new(athlete_id: SecureRandom.uuid,
      cardio_sessions_per_week: 5, strength_sessions_per_week: 4)

    { 0 => 7, 5 => 2, 7 => 0 }.each do |active, rest|
      philosophy.active_days_per_week = active
      assert philosophy.valid?
      assert_equal rest, philosophy.rest_days_per_week
    end
  end

  test "validates ownership and target bounds" do
    philosophy = TrainingPhilosophy.new(active_days_per_week: 8,
      cardio_sessions_per_week: -1, strength_sessions_per_week: 2_147_483_648)

    assert_not philosophy.valid?
    assert_equal %i[active_days_per_week athlete_id cardio_sessions_per_week strength_sessions_per_week],
      philosophy.errors.attribute_names.sort
  end

  test "the database rejects invalid targets even without model validations" do
    assert_raises ActiveRecord::StatementInvalid do
      TrainingPhilosophy.insert_all!([ {
        athlete_id: SecureRandom.uuid, active_days_per_week: 8,
        cardio_sessions_per_week: 3, strength_sessions_per_week: 2
      } ])
    end
  end
end
