-- Membership rules (docs/ARCHITECTURE.md §6, increment 1.6), checked at COMMIT:
--   * an organization that still exists has at least one owner;
--   * a personal organization has exactly one membership: its personal owner, as owner.
-- Deferred, so a transaction can create an organization and then its owner membership, or
-- promote one owner and then demote the other. An organization deleted in the same
-- transaction (cascade) is skipped. Errors use SQLSTATE 23514 (check_violation).
CREATE FUNCTION assert_membership_rules(org_id uuid) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  org organizations%ROWTYPE;
BEGIN
  SELECT * INTO org FROM organizations WHERE id = org_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF org.kind = 'personal' THEN
    IF (SELECT count(*) FROM memberships WHERE organization_id = org_id) <> 1
       OR NOT EXISTS (
         SELECT 1 FROM memberships
         WHERE organization_id = org_id
           AND user_id = org.personal_owner_user_id
           AND role = 'owner'
       ) THEN
      RAISE EXCEPTION 'personal organization % must have exactly one member, its owner', org_id
        USING ERRCODE = 'check_violation', CONSTRAINT = 'memberships_personal_organization';
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM memberships WHERE organization_id = org_id AND role = 'owner'
  ) THEN
    RAISE EXCEPTION 'organization % must keep at least one owner', org_id
      USING ERRCODE = 'check_violation', CONSTRAINT = 'memberships_owner_required';
  END IF;
END;
$$;
--> statement-breakpoint
CREATE FUNCTION memberships_check_rules() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM assert_membership_rules(OLD.organization_id);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    PERFORM assert_membership_rules(NEW.organization_id);
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER memberships_rules
  AFTER INSERT OR UPDATE OR DELETE ON memberships
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION memberships_check_rules();
--> statement-breakpoint
CREATE FUNCTION organizations_check_rules() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM assert_membership_rules(NEW.id);
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER organizations_rules
  AFTER INSERT OR UPDATE OF kind, personal_owner_user_id ON organizations
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION organizations_check_rules();
