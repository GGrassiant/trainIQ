# typed: true

require "test_helper"
require "json_schemer"
require "open3"
require "yaml"

class TrainingPhilosophiesTest < ActionDispatch::IntegrationTest
  CONTRACT = JSONSchemer.openapi(YAML.safe_load_file(Rails.root.join("openapi.yaml")))
  CONTRACT_PATH = "#/paths/~1athletes~1%7Bathlete_id%7D~1training_philosophy"
  REQUEST_SCHEMA = "#{CONTRACT_PATH}/put/requestBody/content/application~1json/schema"

  setup do
    @athlete_id = SecureRandom.uuid
    @path = "/athletes/#{@athlete_id}/training_philosophy"
    @targets = { active_days_per_week: 5, cardio_sessions_per_week: 3, strength_sessions_per_week: 2 }
  end

  test "the OpenAPI document is valid" do
    errors = CONTRACT.validate.to_a
    assert_empty errors, errors.map { |error| error.fetch("error") }.join("\n")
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
    assert_contract_response("get")
    assert_equal({ "errors" => [ { "code" => "not_found" } ] }, integration_session.response.parsed_body)

    assert_contract_body(REQUEST_SCHEMA, @targets.stringify_keys)
    put @path, params: @targets, as: :json
    assert_response :created
    assert_contract_response("put")
    assert_equal @targets.merge(rest_days_per_week: 2).stringify_keys, integration_session.response.parsed_body

    other_path = "/athletes/#{SecureRandom.uuid}/training_philosophy"
    put other_path, params: @targets, as: :json
    assert_response :created

    replacement = { active_days_per_week: 4, cardio_sessions_per_week: 5, strength_sessions_per_week: 4 }
    assert_no_difference("TrainingPhilosophy.count") do
      put @path, params: replacement, as: :json
      assert_response :ok
      assert_contract_response("put")
      put @path, params: replacement, as: :json
      assert_response :ok
    end

    get @path
    assert_response :ok
    assert_contract_response("get")
    assert_equal replacement.merge(rest_days_per_week: 3).stringify_keys, integration_session.response.parsed_body

    get other_path
    assert_response :ok
    assert_equal @targets.merge(rest_days_per_week: 2).stringify_keys, integration_session.response.parsed_body
  end

  test "rejects invalid identifiers and malformed or unexpected input" do
    get "/athletes/not-a-uuid/training_philosophy"
    assert_response :bad_request
    assert_contract_response("get")
    assert_equal "invalid_athlete_id", integration_session.response.parsed_body.fetch("errors").first.fetch("code")

    put "/athletes/not-a-uuid/training_philosophy", params: @targets, as: :json
    assert_response :bad_request
    assert_contract_response("put")
    assert_equal "invalid_athlete_id", integration_session.response.parsed_body.fetch("errors").first.fetch("code")

    missing_key = @targets.except(:active_days_per_week)
    string_count = @targets.merge(active_days_per_week: "5")
    [ missing_key, string_count ].each do |payload|
      assert_contract_body(REQUEST_SCHEMA, payload.stringify_keys, valid: false)
    end

    [
      missing_key,
      @targets.merge(athlete_id: SecureRandom.uuid),
      @targets.merge(rest_days_per_week: 2),
      string_count,
      @targets.merge(active_days_per_week: 5.0),
      @targets.merge(active_days_per_week: nil),
      [ @targets ]
    ].each do |payload|
      put @path, params: payload, as: :json
      assert_response :bad_request
      assert_contract_response("put")
      assert_equal({ "errors" => [ { "code" => "invalid_payload" } ] }, integration_session.response.parsed_body)
    end

    put @path, params: "{", headers: { "Content-Type" => "application/json" }
    assert_response :bad_request
    assert_contract_response("put")
    assert_equal({ "errors" => [ { "code" => "invalid_payload" } ] }, integration_session.response.parsed_body)
    assert_not TrainingPhilosophy.exists?(athlete_id: @athlete_id)
  end

  test "reports out-of-range targets without replacing saved values" do
    out_of_range = @targets.merge(active_days_per_week: 8)
    assert_contract_body(REQUEST_SCHEMA, out_of_range.stringify_keys)
    put @path, params: out_of_range, as: :json
    assert_response :unprocessable_content
    assert_contract_response("put")
    assert_equal [ { "code" => "out_of_range", "field" => "active_days_per_week" } ],
      integration_session.response.parsed_body.fetch("errors")
    assert_not TrainingPhilosophy.exists?(athlete_id: @athlete_id)

    put @path, params: @targets, as: :json
    assert_response :created

    put @path, params: @targets.merge(active_days_per_week: 8, strength_sessions_per_week: 2_147_483_648), as: :json
    assert_response :unprocessable_content
    assert_contract_response("put")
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

  private

  def assert_contract_response(method)
    response = integration_session.response
    assert_equal "application/json", response.media_type
    pointer = "#{CONTRACT_PATH}/#{method}/responses/#{response.status}/content/application~1json/schema"
    assert_contract_body(pointer, response.parsed_body)
  end

  def assert_contract_body(pointer, body, valid: true)
    errors = CONTRACT.ref(pointer).validate(body).to_a
    if valid
      assert_empty errors, errors.map { |error| error.fetch("error") }.join("\n")
    else
      refute_empty errors, "Expected #{pointer} to reject #{body.inspect}"
    end
  end
end
