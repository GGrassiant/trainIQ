# typed: true

require "test_helper"
require "open3"

class TrainingPhilosophiesTest < ActionDispatch::IntegrationTest
  setup do
    @athlete_id = SecureRandom.uuid
    @path = "/athletes/#{@athlete_id}/training_philosophy"
    @targets = { active_days_per_week: 5, cardio_sessions_per_week: 3, strength_sessions_per_week: 2 }
  end

  test "replacing existing targets does not attempt an insert" do
    put @path, params: @targets, as: :json
    assert_response :created

    statements = []
    subscriber = ->(_name, _start, _finish, _id, payload) { statements << payload[:sql] }
    ActiveSupport::Notifications.subscribed(subscriber, "sql.active_record") do
      put @path, params: @targets.merge(active_days_per_week: 4), as: :json
    end

    assert_response :ok
    assert_not statements.any? { |sql| sql.match?(/\AINSERT INTO "training_philosophies"/i) }
  end

  test "reads and replaces one athlete's targets without changing another athlete's targets" do
    get @path
    assert_response :not_found
    assert_equal({ "errors" => [ { "code" => "not_found" } ] }, integration_session.response.parsed_body)

    put @path, params: @targets, as: :json
    assert_response :created
    assert_equal @targets.merge(rest_days_per_week: 2).stringify_keys, integration_session.response.parsed_body

    other_path = "/athletes/#{SecureRandom.uuid}/training_philosophy"
    put other_path, params: @targets, as: :json
    assert_response :created

    replacement = { active_days_per_week: 4, cardio_sessions_per_week: 5, strength_sessions_per_week: 4 }
    assert_no_difference("TrainingPhilosophy.count") do
      put @path, params: replacement, as: :json
      assert_response :ok
      put @path, params: replacement, as: :json
      assert_response :ok
    end

    get @path
    assert_response :ok
    assert_equal replacement.merge(rest_days_per_week: 3).stringify_keys, integration_session.response.parsed_body

    get other_path
    assert_response :ok
    assert_equal @targets.merge(rest_days_per_week: 2).stringify_keys, integration_session.response.parsed_body
  end

  test "rejects invalid identifiers and malformed or unexpected input" do
    get "/athletes/not-a-uuid/training_philosophy"
    assert_response :bad_request
    assert_equal "invalid_athlete_id", integration_session.response.parsed_body.fetch("errors").first.fetch("code")

    [
      @targets.except(:active_days_per_week),
      @targets.merge(athlete_id: SecureRandom.uuid),
      @targets.merge(rest_days_per_week: 2),
      @targets.merge(active_days_per_week: "5"),
      @targets.merge(active_days_per_week: 5.0),
      @targets.merge(active_days_per_week: nil),
      [ @targets ]
    ].each do |payload|
      put @path, params: payload, as: :json
      assert_response :bad_request
      assert_equal({ "errors" => [ { "code" => "invalid_payload" } ] }, integration_session.response.parsed_body)
    end

    put @path, params: "{", headers: { "Content-Type" => "application/json" }
    assert_response :bad_request
    assert_equal({ "errors" => [ { "code" => "invalid_payload" } ] }, integration_session.response.parsed_body)
    assert_not TrainingPhilosophy.exists?(athlete_id: @athlete_id)
  end

  test "reports out-of-range targets without replacing saved values" do
    put @path, params: @targets.merge(active_days_per_week: 8), as: :json
    assert_response :unprocessable_content
    assert_equal [ { "code" => "out_of_range", "field" => "active_days_per_week" } ],
      integration_session.response.parsed_body.fetch("errors")
    assert_not TrainingPhilosophy.exists?(athlete_id: @athlete_id)

    put @path, params: @targets, as: :json
    assert_response :created

    put @path, params: @targets.merge(active_days_per_week: 8, strength_sessions_per_week: 2_147_483_648), as: :json
    assert_response :unprocessable_content
    assert_equal [
      { "code" => "out_of_range", "field" => "active_days_per_week" },
      { "code" => "out_of_range", "field" => "strength_sessions_per_week" }
    ], integration_session.response.parsed_body.fetch("errors")

    get @path
    assert_equal @targets.merge(rest_days_per_week: 2).stringify_keys, integration_session.response.parsed_body
  end

  test "production does not route training philosophy reads or writes" do
    routes, errors, status = Open3.capture3(
      { "RAILS_ENV" => "production", "RAILS_MASTER_KEY" => nil, "SECRET_KEY_BASE_DUMMY" => "1" },
      "bin/rails", "routes", chdir: Rails.root
    )

    assert status.success?, errors
    assert_includes routes, "rails/health#show"
    assert_no_match %r{\b(?:GET|PUT)\s+\S*training_philosophy\b}, routes
  end
end
