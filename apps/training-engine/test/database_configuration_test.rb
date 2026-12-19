# typed: true

require "minitest/autorun"
require_relative "../config/application"
require "active_record/database_configurations"

class DatabaseConfigurationTest < Minitest::Test
  def test_test_database_ignores_an_inherited_development_url
    original_environment = Rails.env
    original_url = ENV["DATABASE_URL"]
    Rails.env = "test"
    ENV["DATABASE_URL"] = "postgresql://127.0.0.1:1/training_engine_development"

    configurations = ActiveRecord::DatabaseConfigurations.new(Rails.application.config.database_configuration)
    test_database = configurations.configs_for(env_name: "test", name: "primary")

    assert_equal "training_engine_test", test_database.database
    assert_nil test_database.host
  ensure
    ENV["DATABASE_URL"] = original_url
    Rails.env = original_environment
  end
end
