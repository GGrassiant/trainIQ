# typed: true

require "test_helper"
require "concurrent"

class TrainingPhilosophyConcurrencyTest < ActionDispatch::IntegrationTest
  self.use_transactional_tests = false

  class InsertRace
    attr_reader :collisions

    def initialize
      @barrier = Concurrent::CyclicBarrier.new(2)
      @collisions = Queue.new
    end

    def start(_name, _id, payload)
      return unless payload.fetch(:sql).start_with?('INSERT INTO "training_philosophies"')

      raise "Both requests did not reach the INSERT" unless @barrier.wait(5)
    end

    def finish(_name, _id, payload)
      @collisions << true if payload[:exception_object].is_a?(ActiveRecord::RecordNotUnique)
    end
  end

  test "concurrent first puts create one row and replace it with one complete set of targets" do
    athlete_id = SecureRandom.uuid
    path = "/athletes/#{athlete_id}/training_philosophy"
    payloads = [
      { active_days_per_week: 5, cardio_sessions_per_week: 3, strength_sessions_per_week: 2 },
      { active_days_per_week: 2, cardio_sessions_per_week: 6, strength_sessions_per_week: 1 }
    ]
    race = InsertRace.new
    outcomes = ActiveSupport::Notifications.subscribed(race, "sql.active_record") do
      payloads.map do |targets|
        Thread.new do
          session = open_session
          session.put path, params: targets, as: :json
          [ session.response.status, targets ]
        end
      end.map(&:value)
    end

    assert_equal 1, race.collisions.size
    assert_equal [ 200, 201 ], outcomes.map(&:first).sort
    assert_equal 1, TrainingPhilosophy.where(athlete_id: athlete_id).count
    replacement = outcomes.to_h.fetch(200)
    get path
    assert_equal replacement.merge(rest_days_per_week: 7 - replacement.fetch(:active_days_per_week)).stringify_keys,
      integration_session.response.parsed_body
  ensure
    TrainingPhilosophy.where(athlete_id: athlete_id).delete_all
  end
end
