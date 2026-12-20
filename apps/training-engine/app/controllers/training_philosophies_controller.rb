# typed: true

class TrainingPhilosophiesController < ApplicationController
  ATHLETE_UUID = /\A[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\z/i
  TARGET_FIELDS = %w[active_days_per_week cardio_sessions_per_week strength_sessions_per_week].freeze

  wrap_parameters false
  before_action :validate_athlete_id
  rescue_from ActionDispatch::Http::Parameters::ParseError, with: :invalid_payload

  def show
    philosophy = TrainingPhilosophy.find_by(athlete_id: request.path_parameters[:athlete_id])
    if philosophy
      render json: targets_json(philosophy)
    else
      render json: { errors: [ { code: "not_found" } ] }, status: :not_found
    end
  end

  def update
    body = request.request_parameters
    unless request.media_type == "application/json" &&
        body.size == TARGET_FIELDS.size && TARGET_FIELDS.all? { |field| body[field].is_a?(Integer) }
      return invalid_payload
    end

    targets = body.symbolize_keys
    philosophy = TrainingPhilosophy.find_or_create_by(athlete_id: request.path_parameters[:athlete_id]) do |record|
      record.assign_attributes(targets)
    end

    created = philosophy.previously_new_record?
    updated = philosophy.with_lock { philosophy.update(targets) } if philosophy.persisted? && !created

    if !philosophy.persisted? || (!created && !updated)
      errors = philosophy.errors.map { |error| { code: "out_of_range", field: error.attribute.to_s } }
      return render json: { errors: errors }, status: :unprocessable_content
    end

    if created
      render json: targets_json(philosophy), status: :created
    else
      render json: targets_json(philosophy)
    end
  end

  private

  def validate_athlete_id
    return if ATHLETE_UUID.match?(request.path_parameters[:athlete_id])

    render json: { errors: [ { code: "invalid_athlete_id", field: "athlete_id" } ] }, status: :bad_request
  end

  def invalid_payload
    render json: { errors: [ { code: "invalid_payload" } ] }, status: :bad_request
  end

  def targets_json(philosophy)
    {
      active_days_per_week: philosophy.active_days_per_week,
      rest_days_per_week: philosophy.rest_days_per_week,
      cardio_sessions_per_week: philosophy.cardio_sessions_per_week,
      strength_sessions_per_week: philosophy.strength_sessions_per_week
    }
  end
end
