import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AffectationServiceComponent } from './affectation-service.component';

describe('AffectationServiceComponent', () => {
  let component: AffectationServiceComponent;
  let fixture: ComponentFixture<AffectationServiceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AffectationServiceComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AffectationServiceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
