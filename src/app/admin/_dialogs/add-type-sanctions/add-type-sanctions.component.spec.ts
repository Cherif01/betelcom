import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddTypeSanctionsComponent } from './add-type-sanctions.component';

describe('AddTypeSanctionsComponent', () => {
  let component: AddTypeSanctionsComponent;
  let fixture: ComponentFixture<AddTypeSanctionsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddTypeSanctionsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddTypeSanctionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
